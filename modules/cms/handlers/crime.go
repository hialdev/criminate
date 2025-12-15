package handlers

import (
	"aldev/modules/cms/models"
	"aldev/utils"
	"fmt"
	"strconv"
	"strings"

	"github.com/go-playground/validator/v10"
	"github.com/gofiber/fiber/v2"
	"github.com/google/uuid"
	"gorm.io/gorm"
)

type CrimeHandlerInitialInput struct {
	InstansiID  *string `json:"instansi_id" validate:"required,uuid"`
	CrimeTypeID *string `json:"crime_type_id" validate:"required,uuid"`
	Count       *int    `json:"count" validate:"required,min=0"`
	Month       *int    `json:"month" validate:"required,min=1,max=12"`
	Year        *int    `json:"year" validate:"required,min=1900,max=2100"`
}

type CrimeHandler struct {
	DB *gorm.DB
}

func NewCrimeHandler(db *gorm.DB) *CrimeHandler {
	return &CrimeHandler{DB: db}
}

func (h *CrimeHandler) GetCrimeHandler(c *fiber.Ctx) error {
	idStr := c.Params("id")
	id, err := uuid.Parse(idStr)
	if err != nil {
		return utils.RespApi(c, "bad", "Id yang diberikan tidak valid", nil)
	}

	var crime models.Crime
	if err := h.DB.Preload("Instansi.City.Province").Preload("CrimeType").First(&crime, "id = ?", id).Error; err != nil {
		return utils.RespApi(c, "ise", "Gagal mendapatkan data Crime", err.Error())
	}

	return utils.RespApi(c, "ok", "Berhasil mendapatkan data Crime", crime)
}

func (h *CrimeHandler) GetAllCrimeHandlers(c *fiber.Ctx) error {
	page, _ := strconv.Atoi(c.Query("page", "1"))
	limit, _ := strconv.Atoi(c.Query("limit", "10"))
	crimeTypeIDs := c.Query("crime_type_ids", "") // multiple crime type IDs separated by comma
	minCount, _ := strconv.Atoi(c.Query("min_count", "0"))
	maxCount, _ := strconv.Atoi(c.Query("max_count", "0"))
	cityID := c.Query("city_id", "")
	provinceID := c.Query("province_id", "")
	instansiID := c.Query("instansi_id", "")
	month, _ := strconv.Atoi(c.Query("month", "0"))
	year, _ := strconv.Atoi(c.Query("year", "0"))
	sort := c.Query("sort", "id")
	order := c.Query("order", "asc")

	offset := (page - 1) * limit

	db := h.DB.Model(&models.Crime{}).
		Preload("Instansi.City.Province").
		Preload("CrimeType")

	// --- Filter by multiple crime types
	if crimeTypeIDs != "" {
		crimeTypeIDList := strings.Split(crimeTypeIDs, ",")
		var validCrimeTypeIDs []uuid.UUID
		for _, ctidStr := range crimeTypeIDList {
			if ctid, err := uuid.Parse(strings.TrimSpace(ctidStr)); err == nil {
				validCrimeTypeIDs = append(validCrimeTypeIDs, ctid)
			}
		}
		if len(validCrimeTypeIDs) > 0 {
			db = db.Where("crime_type_id IN ?", validCrimeTypeIDs)
		}
	}

	// --- Filter by count range
	if minCount > 0 {
		db = db.Where("count >= ?", minCount)
	}
	if maxCount > 0 {
		db = db.Where("count <= ?", maxCount)
	}

	// --- Filter by instansi
	if instansiID != "" {
		if iid, err := uuid.Parse(instansiID); err == nil {
			db = db.Where("instansi_id = ?", iid)
		}
	}

	// --- Filter by city (through instansi)
	if cityID != "" {
		if cid, err := uuid.Parse(cityID); err == nil {
			db = db.Joins("JOIN instansis ON instansis.id = crimes.instansi_id").
				Where("instansis.city_id = ?", cid)
		}
	}

	// --- Filter by province (through instansi -> city)
	if provinceID != "" {
		if pid, err := uuid.Parse(provinceID); err == nil {
			db = db.Joins("JOIN instansis ON instansis.id = crimes.instansi_id").
				Joins("JOIN cities ON cities.id = instansis.city_id").
				Where("cities.province_id = ?", pid)
		}
	}

	// --- Filter by month
	if month > 0 && month <= 12 {
		db = db.Where("month = ?", month)
	}

	// --- Filter by year
	if year > 0 {
		db = db.Where("year = ?", year)
	}

	// --- Hitung total
	var total int64
	if err := db.Count(&total).Error; err != nil {
		return utils.RespApi(c, "ise", "Gagal hitung total", err.Error())
	}

	// --- Sorting (whitelisted)
	validSortFields := map[string]string{
		"id":         "id",
		"count":      "count",
		"month":      "month",
		"year":       "year",
		"created_at": "created_at",
	}
	sortBy, ok := validSortFields[sort]
	if !ok {
		sortBy = "id"
	}
	db = db.Order(fmt.Sprintf("%s %s", sortBy, order))

	// --- Ambil data
	var crimes []models.Crime
	if err := db.Offset(offset).Limit(limit).Find(&crimes).Error; err != nil {
		return utils.RespApi(c, "ise", "Gagal ambil data", err.Error())
	}

	totalPages := (total + int64(limit) - 1) / int64(limit)

	result := fiber.Map{
		"crimes": crimes,
		"pagination": fiber.Map{
			"total":      total,
			"page":       page,
			"limit":      limit,
			"totalPages": totalPages,
		},
	}

	return utils.RespApi(c, "ok", "Berhasil mendapatkan data crimes", result)
}

func (h *CrimeHandler) AddCrimeHandler(c *fiber.Ctx) error {
	var input CrimeHandlerInitialInput

	if err := c.BodyParser(&input); err != nil {
		return utils.RespApi(c, "bad", "Request Body tidak valid", err.Error())
	}

	if err := utils.Validate.Struct(input); err != nil {
		if verrs, ok := err.(validator.ValidationErrors); ok {
			return utils.RespApi(c, "bad", "Validasi gagal", verrs.Translate(utils.Translator))
		}
		return utils.RespApi(c, "bad", "Validasi gagal", err.Error())
	}

	instansiID, err := uuid.Parse(*input.InstansiID)
	if err != nil {
		return utils.RespApi(c, "bad", "Instansi ID tidak valid", nil)
	}

	crimeTypeID, err := uuid.Parse(*input.CrimeTypeID)
	if err != nil {
		return utils.RespApi(c, "bad", "Crime Type ID tidak valid", nil)
	}

	crime := models.Crime{
		InstansiID:  instansiID,
		CrimeTypeID: crimeTypeID,
		Count:       input.Count,
		Month:       input.Month,
		Year:        input.Year,
	}

	if err := h.DB.Create(&crime).Error; err != nil {
		return utils.RespApi(c, "ise", "Tidak dapat membuat Crime", err.Error())
	}

	// Load relations
	h.DB.Preload("Instansi.City.Province").Preload("CrimeType").First(&crime, "id = ?", crime.ID)

	return utils.RespApi(c, "ok", "Berhasil membuat data Crime", crime)
}

func (h *CrimeHandler) UpdateCrimeHandler(c *fiber.Ctx) error {
	idParam := c.Params("id")
	id, err := uuid.Parse(idParam)
	if err != nil {
		return utils.RespApi(c, "bad", "ID yang diberikan tidak valid", nil)
	}

	var crime models.Crime
	if err := h.DB.First(&crime, "id = ?", id).Error; err != nil {
		return utils.RespApi(c, "ise", "Gagal Mendapatkan Crime", err.Error())
	}

	var input CrimeHandlerInitialInput

	if err := c.BodyParser(&input); err != nil {
		return utils.RespApi(c, "bad", "Request Body tidak valid", err.Error())
	}

	if err := utils.Validate.Struct(input); err != nil {
		if verrs, ok := err.(validator.ValidationErrors); ok {
			return utils.RespApi(c, "bad", "Validasi gagal", verrs.Translate(utils.Translator))
		}
		return utils.RespApi(c, "bad", "Validasi gagal", err.Error())
	}

	instansiID, err := uuid.Parse(*input.InstansiID)
	if err != nil {
		return utils.RespApi(c, "bad", "Instansi ID tidak valid", nil)
	}

	crimeTypeID, err := uuid.Parse(*input.CrimeTypeID)
	if err != nil {
		return utils.RespApi(c, "bad", "Crime Type ID tidak valid", nil)
	}

	updates := map[string]interface{}{
		"instansi_id":   instansiID,
		"crime_type_id": crimeTypeID,
		"count":         input.Count,
		"month":         input.Month,
		"year":          input.Year,
	}

	if err := h.DB.Model(&crime).Updates(updates).Error; err != nil {
		return utils.RespApi(c, "ise", "Gagal memperbarui data Crime", err.Error())
	}

	// Ambil data terbaru
	if err := h.DB.Preload("Instansi.City.Province").Preload("CrimeType").First(&crime, "id = ?", id).Error; err != nil {
		return utils.RespApi(c, "ise", "Gagal mendapatkan data terbaru", err.Error())
	}

	return utils.RespApi(c, "ok", "Berhasil memperbarui data Crime", crime)
}

func (h *CrimeHandler) DeleteCrimeHandler(c *fiber.Ctx) error {
	idParam := c.Params("id")
	id, err := uuid.Parse(idParam)
	if err != nil {
		return utils.RespApi(c, "bad", "ID yang diberikan tidak valid", nil)
	}

	var crime models.Crime
	if err := h.DB.First(&crime, "id = ?", id).Error; err != nil {
		return utils.RespApi(c, "ise", "Gagal Mendapatkan Crime", err.Error())
	}

	if err := h.DB.Delete(&crime).Error; err != nil {
		return utils.RespApi(c, "ise", "Gagal Menghapus Crime", err.Error())
	}

	return utils.RespApi(c, "ok", "Berhasil Menghapus Crime", nil)
}
