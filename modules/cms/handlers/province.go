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

type ProvinceHandlerInitialInput struct {
	Name *string `json:"name" validate:"required,max=255"`
}

type ProvinceHandler struct {
	DB *gorm.DB
}

func NewProvinceHandler(db *gorm.DB) *ProvinceHandler {
	return &ProvinceHandler{DB: db}
}

func (h *ProvinceHandler) GetProvinceHandler(c *fiber.Ctx) error {
	idStr := c.Params("id")
	id, err := uuid.Parse(idStr)
	if err != nil {
		return utils.RespApi(c, "bad", "Id yang diberikan tidak valid", nil)
	}

	var province models.Province
	if err := h.DB.First(&province, "id = ?", id).Error; err != nil {
		return utils.RespApi(c, "ise", "Gagal mendapatkan data Province", err.Error())
	}

	return utils.RespApi(c, "ok", "Berhasil mendapatkan data Province", province)
}

func (h *ProvinceHandler) GetAllProvinceHandlers(c *fiber.Ctx) error {
	page, _ := strconv.Atoi(c.Query("page", "1"))
	limit, _ := strconv.Atoi(c.Query("limit", "10"))
	search := strings.ToLower(c.Query("search", ""))
	sort := c.Query("sort", "id")
	order := c.Query("order", "asc")

	offset := (page - 1) * limit

	db := h.DB.Model(&models.Province{})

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
	var provinces []models.Province
	if err := db.Offset(offset).Limit(limit).Find(&provinces).Error; err != nil {
		return utils.RespApi(c, "ise", "Gagal ambil data", err.Error())
	}

	totalPages := (total + int64(limit) - 1) / int64(limit)

	result := fiber.Map{
		"provinces": provinces,
		"pagination": fiber.Map{
			"total":      total,
			"page":       page,
			"limit":      limit,
			"totalPages": totalPages,
		},
	}

	return utils.RespApi(c, "ok", "Berhasil mendapatkan data provinces", result)
}

func (h *ProvinceHandler) AddProvinceHandler(c *fiber.Ctx) error {
	var input ProvinceHandlerInitialInput

	if err := c.BodyParser(&input); err != nil {
		return utils.RespApi(c, "bad", "Request Body tidak valid", err.Error())
	}

	if err := utils.Validate.Struct(input); err != nil {
		if verrs, ok := err.(validator.ValidationErrors); ok {
			return utils.RespApi(c, "bad", "Validasi gagal", verrs.Translate(utils.Translator))
		}
		return utils.RespApi(c, "bad", "Validasi gagal", err.Error())
	}

	province := models.Province{
		Name: input.Name,
	}

	if err := h.DB.Create(&province).Error; err != nil {
		return utils.RespApi(c, "ise", "Tidak dapat membuat Province", err.Error())
	}

	return utils.RespApi(c, "ok", "Berhasil membuat data Province", province)
}

func (h *ProvinceHandler) UpdateProvinceHandler(c *fiber.Ctx) error {
	idParam := c.Params("id")
	id, err := uuid.Parse(idParam)
	if err != nil {
		return utils.RespApi(c, "bad", "ID yang diberikan tidak valid", nil)
	}

	var province models.Province
	if err := h.DB.First(&province, "id = ?", id).Error; err != nil {
		return utils.RespApi(c, "ise", "Gagal Mendapatkan Province", err.Error())
	}

	var input ProvinceHandlerInitialInput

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

	if err := h.DB.Model(&province).Updates(updates).Error; err != nil {
		return utils.RespApi(c, "ise", "Gagal memperbarui data Province", err.Error())
	}

	// Ambil data terbaru
	if err := h.DB.First(&province, "id = ?", id).Error; err != nil {
		return utils.RespApi(c, "ise", "Gagal mendapatkan data terbaru", err.Error())
	}

	return utils.RespApi(c, "ok", "Berhasil memperbarui data Province", province)
}

func (h *ProvinceHandler) DeleteProvinceHandler(c *fiber.Ctx) error {
	idParam := c.Params("id")
	id, err := uuid.Parse(idParam)
	if err != nil {
		return utils.RespApi(c, "bad", "ID yang diberikan tidak valid", nil)
	}

	var province models.Province
	if err := h.DB.First(&province, "id = ?", id).Error; err != nil {
		return utils.RespApi(c, "ise", "Gagal Mendapatkan Province", err.Error())
	}

	if err := h.DB.Delete(&province).Error; err != nil {
		return utils.RespApi(c, "ise", "Gagal Menghapus Province", err.Error())
	}

	return utils.RespApi(c, "ok", "Berhasil Menghapus Province", nil)
}
