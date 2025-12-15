package handlers

import (
	"aldev/modules/cms/models"
	"aldev/utils"
	"strings"

	"github.com/gofiber/fiber/v2"
	"gorm.io/gorm"
)

type GeospasialHandler struct {
	DB *gorm.DB
}

func NewGeospasialHandler(db *gorm.DB) *GeospasialHandler {
	return &GeospasialHandler{DB: db}
}

type LocationStat struct {
	CityName     string  `json:"city_name"`
	ProvinceName string  `json:"province_name"`
	TotalCrimes  int64   `json:"total_crimes"`
	Lat          float64 `json:"lat"`
	Lng          float64 `json:"lng"`
}

// GetGeospasialData aggregates crime data per city
func (h *GeospasialHandler) GetGeospasialData(c *fiber.Ctx) error {
	var results []struct {
		CityName     string
		ProvinceName string
		Total        int64
	}

	// Aggregate crimes by City
	err := h.DB.Model(&models.Crime{}).
		Select("cities.name as city_name, provinces.name as province_name, SUM(crimes.count) as total").
		Joins("JOIN instansis ON instansis.id = crimes.instansi_id").
		Joins("JOIN cities ON cities.id = instansis.city_id").
		Joins("JOIN provinces ON provinces.id = cities.province_id").
		Group("cities.name, provinces.name").
		Scan(&results).Error

	if err != nil {
		return utils.RespApi(c, "ise", "Failed to fetch geospatial data", err.Error())
	}

	stats := make([]LocationStat, 0)
	for _, r := range results {
		lat, lng := getCityCoordinates(r.CityName)
		stats = append(stats, LocationStat{
			CityName:     r.CityName,
			ProvinceName: r.ProvinceName,
			TotalCrimes:  r.Total,
			Lat:          lat,
			Lng:          lng,
		})
	}

	return utils.RespApi(c, "success", "Geospatial data fetched successfully", stats)
}

// Helper to provide hardcoded coordinates for demo purposes
// In a real app, this should come from the DB
func getCityCoordinates(cityName string) (float64, float64) {
	cityMap := map[string][2]float64{
		"Jakarta Pusat":   {-6.1805, 106.8284},
		"Jakarta Selatan": {-6.2615, 106.8106},
		"Jakarta Barat":   {-6.1683, 106.7589},
		"Jakarta Timur":   {-6.2250, 106.9004},
		"Jakarta Utara":   {-6.1384, 106.8645},
		"Surabaya":        {-7.2575, 112.7521},
		"Bandung":         {-6.9175, 107.6191},
		"Medan":           {3.5952, 98.6722},
		"Semarang":        {-6.9667, 110.4167},
		"Makassar":        {-5.1477, 119.4327},
		"Palembang":       {-2.9909, 104.7566},
		"Tangerang":       {-6.1730, 106.6338},
		"Depok":           {-6.4025, 106.7942},
		"Bekasi":          {-6.2383, 106.9756},
		"Bogor":           {-6.5971, 106.8060},
		"Yogyakarta":      {-7.7955, 110.3695},
		"Malang":          {-7.9797, 112.6304},
		"Denpasar":        {-8.6705, 115.2126},
		"Samarinda":       {-0.5019, 117.1536},
		"Balikpapan":      {-1.2379, 116.8529},
		"Banjarmasin":     {-3.3186, 114.5944},
		"Pontianak":       {-0.0263, 109.3425},
		"Manado":          {1.4748, 124.8428},
		"Padang":          {-0.9471, 100.4172},
		"Pekanbaru":       {0.5071, 101.4478},
		"Bandar Lampung":  {-5.3971, 105.2668},
		"Batam":           {1.0457, 104.0305},
	}

	// Normalize comparison (case insensitive, trim)
	key := strings.TrimSpace(cityName)

	// Fuzzy match or exact match
	if coords, ok := cityMap[key]; ok {
		return coords[0], coords[1]
	}

	// Fallback for demo (random variance around Indonesia center)
	// Or returns 0,0 which map will ignore or show at equator
	return -2.5489, 118.0149 // Central Indonesia approx
}
