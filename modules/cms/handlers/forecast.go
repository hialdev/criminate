package handlers

import (
	"aldev/modules/cms/models"
	"aldev/utils"
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"math"
	"net/http"
	"os"
	"sort"
	"strconv"
	"time"

	"github.com/gofiber/fiber/v2"
	"github.com/google/uuid"
	"gorm.io/gorm"
)

type ForecastHandler struct {
	DB *gorm.DB
}

func NewForecastHandler(db *gorm.DB) *ForecastHandler {
	return &ForecastHandler{DB: db}
}

// TimeSeriesPoint represents a single point in the time series
type TimeSeriesPoint struct {
	Year  int     `json:"year"`
	Month int     `json:"month"`
	Value float64 `json:"value"`
	Label string  `json:"label"`
}

// ARIMAParameters represents ARIMA model parameters
type ARIMAParameters struct {
	P              int    `json:"p"`
	D              int    `json:"d"`
	Q              int    `json:"q"`
	Method         string `json:"method"`
	WindowSize     int    `json:"window_size"`
	DataPoints     int    `json:"data_points"`
	ForecastPoints int    `json:"forecast_points"`
}

// ConfidenceInterval represents forecast confidence bounds
type ConfidenceInterval struct {
	Lower float64 `json:"lower"`
	Upper float64 `json:"upper"`
}

// ForecastResult represents the complete forecast response
type ForecastResult struct {
	Historical          []TimeSeriesPoint    `json:"historical"`
	Forecast            []TimeSeriesPoint    `json:"forecast"`
	MAE                 float64              `json:"mae"`
	RMSE                float64              `json:"rmse"`
	MAPE                float64              `json:"mape"` // Added MAPE
	Parameters          ARIMAParameters      `json:"parameters"`
	AIC                 *float64             `json:"aic,omitempty"`
	BIC                 *float64             `json:"bic,omitempty"`
	ConfidenceIntervals []ConfidenceInterval `json:"confidence_intervals,omitempty"`
	Filters             fiber.Map            `json:"filters"`
	ScalerMin           *float64             `json:"scaler_min,omitempty"`
	ScalerMax           *float64             `json:"scaler_max,omitempty"`
}

type PythonForecastRequest struct {
	HistoricalData  []TimeSeriesPoint `json:"historical_data"`
	ForecastMonths  int               `json:"forecast_months"`
	ApplyIQRCapping bool              `json:"apply_iqr_capping"`
	LogTransform    bool              `json:"log_transform"`
	Method          string            `json:"method"`
}

// PythonForecastResponse from Python service
type PythonForecastResponse struct {
	Historical          []TimeSeriesPoint    `json:"historical"`
	Forecast            []TimeSeriesPoint    `json:"forecast"`
	MAE                 float64              `json:"mae"`
	RMSE                float64              `json:"rmse"`
	MAPE                float64              `json:"mape"`
	Parameters          ARIMAParameters      `json:"parameters"`
	AIC                 float64              `json:"aic"`
	BIC                 float64              `json:"bic"`
	ConfidenceIntervals []ConfidenceInterval `json:"confidence_intervals"`
	ScalerMin           *float64             `json:"scaler_min"`
	ScalerMax           *float64             `json:"scaler_max"`
}

// GetForecastHandler handles crime forecasting requests
func (h *ForecastHandler) GetForecastHandler(c *fiber.Ctx) error {
	var fromDate time.Time
	var toDate time.Time
	var err error

	// Parse parameters
	if c.Query("from_date") != "" {
		fdStr := c.Query("from_date")
		if len(fdStr) >= 10 {
			fdStr = fdStr[:10]
		}
		fromDate, err = time.Parse("2006-01-02", fdStr)
		if err != nil {
			return utils.RespApi(c, "bad", "Format tanggal 'from_date' salah. Gunakan YYYY-MM-DD", nil)
		}
	}
	if c.Query("to_date") != "" {
		tdStr := c.Query("to_date")
		if len(tdStr) >= 10 {
			tdStr = tdStr[:10]
		}
		toDate, err = time.Parse("2006-01-02", tdStr)
		if err != nil {
			return utils.RespApi(c, "bad", "Format tanggal 'to_date' salah. Gunakan YYYY-MM-DD", nil)
		}
	}

	cityID := c.Query("city_id", "")
	provinceID := c.Query("province_id", "")
	instansiID := c.Query("instansi_id", "")
	crimeTypeID := c.Query("crime_type_id", "")
	forecastMonths, _ := strconv.Atoi(c.Query("forecast_months", "12"))

	// New parameters
	capOutlier, _ := strconv.ParseBool(c.Query("cap_outlier", "false"))
	logTransform, _ := strconv.ParseBool(c.Query("log_transform", "false"))
	method := c.Query("method", "auto") // Default to "auto"

	// Validate forecast_months
	if forecastMonths < 1 || forecastMonths > 36 {
		return utils.RespApi(c, "bad", "Forecast months must be between 1 and 36", nil)
	}

	db := h.DB.Model(&models.Crime{})

	// Apply date range filters
	if !fromDate.IsZero() {
		db = db.Where("year > ? OR (year = ? AND month >= ?)",
			fromDate.Year(), fromDate.Year(), int(fromDate.Month()))
	}
	if !toDate.IsZero() {
		db = db.Where("year < ? OR (year = ? AND month <= ?)",
			toDate.Year(), toDate.Year(), int(toDate.Month()))
	}

	// Apply other filters
	if instansiID != "" {
		if iid, err := uuid.Parse(instansiID); err == nil {
			db = db.Where("instansi_id = ?", iid)
		}
	} else {
		// If instansi not selected, check city/province
		if cityID != "" {
			if cid, err := uuid.Parse(cityID); err == nil {
				db = db.Joins("JOIN instansis ON instansis.id = crimes.instansi_id").
					Where("instansis.city_id = ?", cid)
			}
		} else if provinceID != "" {
			if pid, err := uuid.Parse(provinceID); err == nil {
				db = db.Joins("JOIN instansis ON instansis.id = crimes.instansi_id").
					Joins("JOIN cities ON cities.id = instansis.city_id").
					Where("cities.province_id = ?", pid)
			}
		}
	}

	if crimeTypeID != "" {
		if ctid, err := uuid.Parse(crimeTypeID); err == nil {
			db = db.Where("crime_type_id = ?", ctid)
		}
	}

	// Fetch historical crime data
	var crimes []models.Crime
	if err := db.Order("year ASC, month ASC").Find(&crimes).Error; err != nil {
		return utils.RespApi(c, "ise", "Failed to fetch historical data", err.Error())
	}

	// Aggregate data by year-month
	historical := aggregateByYearMonth(crimes)

	// Sort by year and month
	sort.Slice(historical, func(i, j int) bool {
		if historical[i].Year != historical[j].Year {
			return historical[i].Year < historical[j].Year
		}
		return historical[i].Month < historical[j].Month
	})

	if len(historical) == 0 {
		return utils.RespApi(c, "empty", "Tidak ada data historis untuk filter ini", nil)
	}

	// Determine Forecast Method
	usePython := false
	selectedMethod := method // Keep track of the method actually used

	// Routing Logic
	switch method {
	case "arima", "prophet":
		usePython = true
	case "sma":
		usePython = false
	case "auto":
		// Auto Rule: >= 30 data points -> ARIMA (Python), else SMA (Local)
		if len(historical) >= 30 {
			usePython = true
			selectedMethod = "arima" // Default auto to arima for sufficient data
		} else {
			usePython = false
			selectedMethod = "sma"
		}
	default:
		// Unknown method, fallback to SMA
		usePython = false
		selectedMethod = "sma"
	}

	var forecastResult *ForecastResult

	if usePython {
		// Check if data is sufficient for Python models
		if len(historical) < 30 {
			fmt.Printf("Warning: Python method '%s' requested but only %d data points available. Falling back to SMA.\n", selectedMethod, len(historical))
			usePython = false // Force fallback
			selectedMethod = "sma"
		} else {
			pythonURL := os.Getenv("PYTHON_FORECAST_URL")
			if pythonURL == "" {
				pythonURL = "http://localhost:8888" // Default updated to 8888
			}

			result, err := callPythonForecast(pythonURL, historical, forecastMonths, capOutlier, logTransform, selectedMethod)
			if err == nil {
				forecastResult = result
			} else {
				// Log error and fall through to SMA
				fmt.Printf("Python forecasting failed or unavailable for method '%s': %v. Falling back to SMA.\n", selectedMethod, err)
				usePython = false // Force fallback
				selectedMethod = "sma"
			}
		}
	}

	if !usePython {
		// Local SMA Calculation (Fallback or Selected)
		smaForecast, err := calculateSMA(historical, forecastMonths, 3) // Using a window size of 3
		if err != nil {
			return utils.RespApi(c, "ise", "Gagal melakukan forecasting SMA: "+err.Error(), nil)
		}
		forecastResult = smaForecast
		forecastResult.Parameters.Method = "SMA (Local Fallback)"
	}

	// Add filters info
	forecastResult.Filters = fiber.Map{
		"from_date":       c.Query("from_date", ""),
		"to_date":         c.Query("to_date", ""),
		"city_id":         cityID,
		"province_id":     provinceID,
		"instansi_id":     instansiID,
		"crime_type_id":   crimeTypeID,
		"forecast_months": forecastMonths,
		"log_transform":   logTransform,
		"cap_outlier":     capOutlier,
		"method":          method,
	}

	return utils.RespApi(c, "ok", "Forecast generated successfully", forecastResult)
}

// callPythonForecast calls the Python service
func callPythonForecast(baseURL string, historical []TimeSeriesPoint, forecastMonths int, capOutlier bool, logTransform bool, method string) (*ForecastResult, error) {
	// Prepare request
	reqBody := PythonForecastRequest{
		HistoricalData:  historical,
		ForecastMonths:  forecastMonths,
		ApplyIQRCapping: capOutlier,
		LogTransform:    logTransform,
		Method:          method,
	}

	jsonData, err := json.Marshal(reqBody)
	if err != nil {
		return nil, fmt.Errorf("failed to marshal request: %w", err)
	}

	// Make HTTP POST request
	resp, err := http.Post(
		baseURL+"/forecast",
		"application/json",
		bytes.NewBuffer(jsonData),
	)
	if err != nil {
		return nil, fmt.Errorf("failed to call Python service: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(resp.Body)
		return nil, fmt.Errorf("Python service returned status %d: %s", resp.StatusCode, string(body))
	}

	// Parse response
	var pythonResp PythonForecastResponse
	if err := json.NewDecoder(resp.Body).Decode(&pythonResp); err != nil {
		return nil, fmt.Errorf("failed to decode response: %w", err)
	}

	// Convert to ForecastResult
	result := &ForecastResult{
		Historical:          pythonResp.Historical,
		Forecast:            pythonResp.Forecast,
		MAE:                 pythonResp.MAE,
		RMSE:                pythonResp.RMSE,
		MAPE:                pythonResp.MAPE,
		Parameters:          pythonResp.Parameters,
		AIC:                 &pythonResp.AIC,
		BIC:                 &pythonResp.BIC,
		ConfidenceIntervals: pythonResp.ConfidenceIntervals,
		ScalerMin:           pythonResp.ScalerMin,
		ScalerMax:           pythonResp.ScalerMax,
	}

	return result, nil
}

// aggregateByYearMonth aggregates crime counts by year and month
func aggregateByYearMonth(crimes []models.Crime) []TimeSeriesPoint {
	aggregated := make(map[string]*TimeSeriesPoint)

	for _, crime := range crimes {
		if crime.Year == nil || crime.Month == nil || crime.Count == nil {
			continue
		}

		key := fmt.Sprintf("%d-%02d", *crime.Year, *crime.Month)

		if point, exists := aggregated[key]; exists {
			point.Value += float64(*crime.Count)
		} else {
			monthNames := []string{"", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"}
			label := fmt.Sprintf("%s %d", monthNames[*crime.Month], *crime.Year)

			aggregated[key] = &TimeSeriesPoint{
				Year:  *crime.Year,
				Month: *crime.Month,
				Value: float64(*crime.Count),
				Label: label,
			}
		}
	}

	// Convert map to slice
	result := make([]TimeSeriesPoint, 0, len(aggregated))
	for _, point := range aggregated {
		result = append(result, *point)
	}

	return result
}

// calculateSMA calculates Simple Moving Average
func calculateSMA(historical []TimeSeriesPoint, forecastMonths int, windowSize int) (*ForecastResult, error) {
	if len(historical) == 0 {
		return nil, fmt.Errorf("no historical data")
	}

	if len(historical) < windowSize {
		windowSize = len(historical)
	}

	// Forecast Logic
	forecast := make([]TimeSeriesPoint, forecastMonths)
	lastPoint := historical[len(historical)-1]

	// Prepare values window
	values := make([]float64, 0, windowSize)
	startIdx := len(historical) - windowSize
	if startIdx < 0 {
		startIdx = 0
	}

	for i := startIdx; i < len(historical); i++ {
		values = append(values, historical[i].Value)
	}

	monthNames := []string{"", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"}

	for i := 0; i < forecastMonths; i++ {
		avg := 0.0
		for _, v := range values {
			avg += v
		}
		if len(values) > 0 {
			avg /= float64(len(values))
		}

		nextMonth := lastPoint.Month + i + 1
		nextYear := lastPoint.Year

		for nextMonth > 12 {
			nextMonth -= 12
			nextYear++
		}

		label := fmt.Sprintf("%s %d", monthNames[nextMonth], nextYear)

		forecast[i] = TimeSeriesPoint{
			Year:  nextYear,
			Month: nextMonth,
			Value: math.Round(avg*100) / 100,
			Label: label,
		}

		// Sliding window
		if len(values) >= windowSize {
			values = values[1:]
		}
		values = append(values, avg)
	}

	// Metrics Calculation (In-sample evaluation)
	var sumAbsError, sumSquaredError, sumAbsPercentError float64
	count := 0

	// Evaluate over the historical period where we can calculate SMA
	for i := windowSize; i < len(historical); i++ {
		avg := 0.0
		for j := i - windowSize; j < i; j++ {
			avg += historical[j].Value
		}
		if windowSize > 0 {
			avg /= float64(windowSize)
		}

		actualValue := historical[i].Value
		predValue := avg

		errVal := actualValue - predValue
		sumAbsError += math.Abs(errVal)
		sumSquaredError += errVal * errVal

		if actualValue != 0 {
			sumAbsPercentError += math.Abs(errVal / actualValue)
		}
		count++
	}

	mae := 0.0
	rmse := 0.0
	mape := 0.0

	if count > 0 {
		mae = sumAbsError / float64(count)
		rmse = math.Sqrt(sumSquaredError / float64(count))
		mape = (sumAbsPercentError / float64(count)) * 100
	}

	return &ForecastResult{
		Historical: historical,
		Forecast:   forecast,
		MAE:        math.Round(mae*100) / 100,
		RMSE:       math.Round(rmse*100) / 100,
		MAPE:       math.Round(mape*100) / 100,
		Parameters: ARIMAParameters{
			Method:         "SMA",
			WindowSize:     windowSize,
			DataPoints:     len(historical),
			ForecastPoints: forecastMonths,
		},
	}, nil
}
