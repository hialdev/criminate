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

type CityHandlerInitialInput struct {
	Name       *string `json:"name" validate:"required,max=255"`
	ProvinceID *string `json:"province_id" validate:"required,uuid"`
}

type CityHandler struct {
	DB *gorm.DB
}

func NewCityHandler(db *gorm.DB) *CityHandler {
	return &CityHandler{DB: db}
}

func (h *CityHandler) GetCityHandler(c *fiber.Ctx) error {
	idStr := c.Params("id")
	id, err := uuid.Parse(idStr)
	if err != nil {
		return utils.RespApi(c, "bad", "Id yang diberikan tidak valid", nil)
	}

	var city models.City
	if err := h.DB.Preload("Province").First(&city, "id = ?", id).Error; err != nil {
		return utils.RespApi(c, "ise", "Gagal mendapatkan data City", err.Error())
	}

	return utils.RespApi(c, "ok", "Berhasil mendapatkan data City", city)
}

func (h *CityHandler) GetAllCityHandlers(c *fiber.Ctx) error {
	page, _ := strconv.Atoi(c.Query("page", "1"))
	limit, _ := strconv.Atoi(c.Query("limit", "10"))
	search := strings.ToLower(c.Query("search", ""))
	provinceIDs := c.Query("province_ids", "") // multiple province IDs separated by comma
	sort := c.Query("sort", "id")
	order := c.Query("order", "asc")

	offset := (page - 1) * limit

	db := h.DB.Model(&models.City{}).Preload("Province")

	// --- Filter search
	if search != "" {
		db = db.Where(`LOWER(name) LIKE ?`, "%"+search+"%")
	}

	// --- Filter by multiple provinces
	if provinceIDs != "" {
		provinceIDList := strings.Split(provinceIDs, ",")
		var validProvinceIDs []uuid.UUID
		for _, pidStr := range provinceIDList {
			if pid, err := uuid.Parse(strings.TrimSpace(pidStr)); err == nil {
				validProvinceIDs = append(validProvinceIDs, pid)
			}
		}
		if len(validProvinceIDs) > 0 {
			db = db.Where("province_id IN ?", validProvinceIDs)
		}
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
	var cities []models.City
	if err := db.Offset(offset).Limit(limit).Find(&cities).Error; err != nil {
		return utils.RespApi(c, "ise", "Gagal ambil data", err.Error())
	}

	totalPages := (total + int64(limit) - 1) / int64(limit)

	result := fiber.Map{
		"cities": cities,
		"pagination": fiber.Map{
			"total":      total,
			"page":       page,
			"limit":      limit,
			"totalPages": totalPages,
		},
	}

	return utils.RespApi(c, "ok", "Berhasil mendapatkan data cities", result)
}

func (h *CityHandler) AddCityHandler(c *fiber.Ctx) error {
	var input CityHandlerInitialInput

	if err := c.BodyParser(&input); err != nil {
		return utils.RespApi(c, "bad", "Request Body tidak valid", err.Error())
	}

	if err := utils.Validate.Struct(input); err != nil {
		if verrs, ok := err.(validator.ValidationErrors); ok {
			return utils.RespApi(c, "bad", "Validasi gagal", verrs.Translate(utils.Translator))
		}
		return utils.RespApi(c, "bad", "Validasi gagal", err.Error())
	}

	provinceID, err := uuid.Parse(*input.ProvinceID)
	if err != nil {
		return utils.RespApi(c, "bad", "Province ID tidak valid", nil)
	}

	city := models.City{
		Name:       input.Name,
		ProvinceID: provinceID,
	}

	if err := h.DB.Create(&city).Error; err != nil {
		return utils.RespApi(c, "ise", "Tidak dapat membuat City", err.Error())
	}

	// Load province relation
	h.DB.Preload("Province").First(&city, "id = ?", city.ID)

	return utils.RespApi(c, "ok", "Berhasil membuat data City", city)
}

func (h *CityHandler) UpdateCityHandler(c *fiber.Ctx) error {
	idParam := c.Params("id")
	id, err := uuid.Parse(idParam)
	if err != nil {
		return utils.RespApi(c, "bad", "ID yang diberikan tidak valid", nil)
	}

	var city models.City
	if err := h.DB.First(&city, "id = ?", id).Error; err != nil {
		return utils.RespApi(c, "ise", "Gagal Mendapatkan City", err.Error())
	}

	var input CityHandlerInitialInput

	if err := c.BodyParser(&input); err != nil {
		return utils.RespApi(c, "bad", "Request Body tidak valid", err.Error())
	}

	if err := utils.Validate.Struct(input); err != nil {
		if verrs, ok := err.(validator.ValidationErrors); ok {
			return utils.RespApi(c, "bad", "Validasi gagal", verrs.Translate(utils.Translator))
		}
		return utils.RespApi(c, "bad", "Validasi gagal", err.Error())
	}

	provinceID, err := uuid.Parse(*input.ProvinceID)
	if err != nil {
		return utils.RespApi(c, "bad", "Province ID tidak valid", nil)
	}

	updates := map[string]interface{}{
		"name":        input.Name,
		"province_id": provinceID,
	}

	if err := h.DB.Model(&city).Updates(updates).Error; err != nil {
		return utils.RespApi(c, "ise", "Gagal memperbarui data City", err.Error())
	}

	// Ambil data terbaru
	if err := h.DB.Preload("Province").First(&city, "id = ?", id).Error; err != nil {
		return utils.RespApi(c, "ise", "Gagal mendapatkan data terbaru", err.Error())
	}

	return utils.RespApi(c, "ok", "Berhasil memperbarui data City", city)
}

func (h *CityHandler) DeleteCityHandler(c *fiber.Ctx) error {
	idParam := c.Params("id")
	id, err := uuid.Parse(idParam)
	if err != nil {
		return utils.RespApi(c, "bad", "ID yang diberikan tidak valid", nil)
	}

	var city models.City
	if err := h.DB.First(&city, "id = ?", id).Error; err != nil {
		return utils.RespApi(c, "ise", "Gagal Mendapatkan City", err.Error())
	}

	if err := h.DB.Delete(&city).Error; err != nil {
		return utils.RespApi(c, "ise", "Gagal Menghapus City", err.Error())
	}

	return utils.RespApi(c, "ok", "Berhasil Menghapus City", nil)
}
