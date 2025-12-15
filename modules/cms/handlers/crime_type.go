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

type CrimeTypeHandlerInitialInput struct {
	Name *string `json:"name" validate:"required,max=255"`
}

type CrimeTypeHandler struct {
	DB *gorm.DB
}

func NewCrimeTypeHandler(db *gorm.DB) *CrimeTypeHandler {
	return &CrimeTypeHandler{DB: db}
}

func (h *CrimeTypeHandler) GetCrimeTypeHandler(c *fiber.Ctx) error {
	idStr := c.Params("id")
	id, err := uuid.Parse(idStr)
	if err != nil {
		return utils.RespApi(c, "bad", "Id yang diberikan tidak valid", nil)
	}

	var crimeType models.CrimeType
	if err := h.DB.First(&crimeType, "id = ?", id).Error; err != nil {
		return utils.RespApi(c, "ise", "Gagal mendapatkan data Crime Type", err.Error())
	}

	return utils.RespApi(c, "ok", "Berhasil mendapatkan data Crime Type", crimeType)
}

func (h *CrimeTypeHandler) GetAllCrimeTypeHandlers(c *fiber.Ctx) error {
	page, _ := strconv.Atoi(c.Query("page", "1"))
	limit, _ := strconv.Atoi(c.Query("limit", "10"))
	search := strings.ToLower(c.Query("search", ""))
	sort := c.Query("sort", "id")
	order := c.Query("order", "asc")

	offset := (page - 1) * limit

	db := h.DB.Model(&models.CrimeType{})

	// --- Filter search
	if search != "" {
		db = db.Where(`LOWER(name) LIKE ?`, "%"+search+"%")
	}

	// --- Hitung total
	var total int64
	if err := db.Count(&total).Error; err != nil {
		return utils.RespApi(c, "ise", "Gagal hitung total", err.Error())
	}

	// --- Sorting (whitelisted)
	validSortFields := map[string]string{
		"id":         "id",
		"name":       "name",
		"created_at": "created_at",
	}
	sortBy, ok := validSortFields[sort]
	if !ok {
		sortBy = "id"
	}
	db = db.Order(fmt.Sprintf("%s %s", sortBy, order))

	// --- Ambil data
	var crimeTypes []models.CrimeType
	if err := db.Offset(offset).Limit(limit).Find(&crimeTypes).Error; err != nil {
		return utils.RespApi(c, "ise", "Gagal ambil data", err.Error())
	}

	totalPages := (total + int64(limit) - 1) / int64(limit)

	result := fiber.Map{
		"crime_types": crimeTypes,
		"pagination": fiber.Map{
			"total":      total,
			"page":       page,
			"limit":      limit,
			"totalPages": totalPages,
		},
	}

	return utils.RespApi(c, "ok", "Berhasil mendapatkan data crime types", result)
}

func (h *CrimeTypeHandler) AddCrimeTypeHandler(c *fiber.Ctx) error {
	var input CrimeTypeHandlerInitialInput

	if err := c.BodyParser(&input); err != nil {
		return utils.RespApi(c, "bad", "Request Body tidak valid", err.Error())
	}

	if err := utils.Validate.Struct(input); err != nil {
		if verrs, ok := err.(validator.ValidationErrors); ok {
			return utils.RespApi(c, "bad", "Validasi gagal", verrs.Translate(utils.Translator))
		}
		return utils.RespApi(c, "bad", "Validasi gagal", err.Error())
	}

	crimeType := models.CrimeType{
		Name: input.Name,
	}

	if err := h.DB.Create(&crimeType).Error; err != nil {
		return utils.RespApi(c, "ise", "Tidak dapat membuat Crime Type", err.Error())
	}

	return utils.RespApi(c, "ok", "Berhasil membuat data Crime Type", crimeType)
}

func (h *CrimeTypeHandler) UpdateCrimeTypeHandler(c *fiber.Ctx) error {
	idParam := c.Params("id")
	id, err := uuid.Parse(idParam)
	if err != nil {
		return utils.RespApi(c, "bad", "ID yang diberikan tidak valid", nil)
	}

	var crimeType models.CrimeType
	if err := h.DB.First(&crimeType, "id = ?", id).Error; err != nil {
		return utils.RespApi(c, "ise", "Gagal Mendapatkan Crime Type", err.Error())
	}

	var input CrimeTypeHandlerInitialInput

	if err := c.BodyParser(&input); err != nil {
		return utils.RespApi(c, "bad", "Request Body tidak valid", err.Error())
	}

	if err := utils.Validate.Struct(input); err != nil {
		if verrs, ok := err.(validator.ValidationErrors); ok {
			return utils.RespApi(c, "bad", "Validasi gagal", verrs.Translate(utils.Translator))
		}
		return utils.RespApi(c, "bad", "Validasi gagal", err.Error())
	}

	updates := map[string]interface{}{
		"name": input.Name,
	}

	if err := h.DB.Model(&crimeType).Updates(updates).Error; err != nil {
		return utils.RespApi(c, "ise", "Gagal memperbarui data Crime Type", err.Error())
	}

	// Ambil data terbaru
	if err := h.DB.First(&crimeType, "id = ?", id).Error; err != nil {
		return utils.RespApi(c, "ise", "Gagal mendapatkan data terbaru", err.Error())
	}

	return utils.RespApi(c, "ok", "Berhasil memperbarui data Crime Type", crimeType)
}

func (h *CrimeTypeHandler) DeleteCrimeTypeHandler(c *fiber.Ctx) error {
	idParam := c.Params("id")
	id, err := uuid.Parse(idParam)
	if err != nil {
		return utils.RespApi(c, "bad", "ID yang diberikan tidak valid", nil)
	}

	var crimeType models.CrimeType
	if err := h.DB.First(&crimeType, "id = ?", id).Error; err != nil {
		return utils.RespApi(c, "ise", "Gagal Mendapatkan Crime Type", err.Error())
	}

	if err := h.DB.Delete(&crimeType).Error; err != nil {
		return utils.RespApi(c, "ise", "Gagal Menghapus Crime Type", err.Error())
	}

	return utils.RespApi(c, "ok", "Berhasil Menghapus Crime Type", nil)
}
