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

type InstansiHandlerInitialInput struct {
	Image            *string `json:"image,omitempty" validate:"omitempty"`
	Title            *string `json:"title" validate:"required,max=255"`
	Slug             *string `json:"slug" validate:"required,max=255"`
	CityID           *string `json:"city_id" validate:"required,uuid"`
	ParentInstansiID *string `json:"parent_instansi_id,omitempty" validate:"omitempty,uuid"`
}

type InstansiHandler struct {
	DB *gorm.DB
}

func NewInstansiHandler(db *gorm.DB) *InstansiHandler {
	return &InstansiHandler{DB: db}
}

func (h *InstansiHandler) GetInstansiHandler(c *fiber.Ctx) error {
	idStr := c.Params("id")
	id, err := uuid.Parse(idStr)
	if err != nil {
		return utils.RespApi(c, "bad", "Id yang diberikan tidak valid", nil)
	}

	var instansi models.Instansi
	if err := h.DB.Preload("City.Province").Preload("ParentInstansi").First(&instansi, "id = ?", id).Error; err != nil {
		return utils.RespApi(c, "ise", "Gagal mendapatkan data Instansi", err.Error())
	}

	return utils.RespApi(c, "ok", "Berhasil mendapatkan data Instansi", instansi)
}

func (h *InstansiHandler) GetAllInstansiHandlers(c *fiber.Ctx) error {
	page, _ := strconv.Atoi(c.Query("page", "1"))
	limit, _ := strconv.Atoi(c.Query("limit", "10"))
	search := strings.ToLower(c.Query("search", ""))
	cityID := c.Query("city_id", "")
	provinceID := c.Query("province_id", "")
	hasParent := c.Query("has_parent", "") // "true" = has parent, "false" = no parent (induk)
	sort := c.Query("sort", "id")
	order := c.Query("order", "asc")

	offset := (page - 1) * limit

	db := h.DB.Model(&models.Instansi{}).Preload("City.Province").Preload("ParentInstansi")

	// --- Filter search by title
	if search != "" {
		db = db.Where(`LOWER(title) LIKE ?`, "%"+search+"%")
	}

	// --- Filter by city
	if cityID != "" {
		if cid, err := uuid.Parse(cityID); err == nil {
			db = db.Where("city_id = ?", cid)
		}
	}

	// --- Filter by province (through city)
	if provinceID != "" {
		if pid, err := uuid.Parse(provinceID); err == nil {
			db = db.Joins("JOIN cities ON cities.id = instansis.city_id").
				Where("cities.province_id = ?", pid)
		}
	}

	// --- Filter by parent status
	if hasParent == "true" {
		db = db.Where("parent_instansi_id IS NOT NULL")
	} else if hasParent == "false" {
		db = db.Where("parent_instansi_id IS NULL")
	}

	// --- Hitung total
	var total int64
	if err := db.Count(&total).Error; err != nil {
		return utils.RespApi(c, "ise", "Gagal hitung total", err.Error())
	}

	// --- Sorting (whitelisted)
	validSortFields := map[string]string{
		"id":         "id",
		"title":      "title",
		"created_at": "created_at",
	}
	sortBy, ok := validSortFields[sort]
	if !ok {
		sortBy = "id"
	}
	db = db.Order(fmt.Sprintf("%s %s", sortBy, order))

	// --- Ambil data
	var instansis []models.Instansi
	if err := db.Offset(offset).Limit(limit).Find(&instansis).Error; err != nil {
		return utils.RespApi(c, "ise", "Gagal ambil data", err.Error())
	}

	totalPages := (total + int64(limit) - 1) / int64(limit)

	result := fiber.Map{
		"instansis": instansis,
		"pagination": fiber.Map{
			"total":      total,
			"page":       page,
			"limit":      limit,
			"totalPages": totalPages,
		},
	}

	return utils.RespApi(c, "ok", "Berhasil mendapatkan data instansis", result)
}

func (h *InstansiHandler) AddInstansiHandler(c *fiber.Ctx) error {
	var input InstansiHandlerInitialInput

	contentType := c.Get("Content-Type")
	if strings.Contains(contentType, "multipart/form-data") {
		// Handle multipart form data for file uploads
		title := c.FormValue("title")
		slug := c.FormValue("slug")
		cityID := c.FormValue("city_id")
		parentInstansiID := c.FormValue("parent_instansi_id")

		input = InstansiHandlerInitialInput{
			Title:  &title,
			Slug:   &slug,
			CityID: &cityID,
		}

		if parentInstansiID != "" {
			input.ParentInstansiID = &parentInstansiID
		}

		// Handle file upload
		if file, err := c.FormFile("image"); err == nil && file != nil {
			filePath, err := utils.UploadFile(c, "image", "instansi")
			if err != nil {
				return utils.RespApi(c, "bad", "Gagal upload image Instansi", err.Error())
			}
			input.Image = &filePath
		}
	} else {
		// Handle JSON data
		if err := c.BodyParser(&input); err != nil {
			return utils.RespApi(c, "bad", "Request Body tidak valid", err.Error())
		}
	}

	if err := utils.Validate.Struct(input); err != nil {
		if verrs, ok := err.(validator.ValidationErrors); ok {
			return utils.RespApi(c, "bad", "Validasi gagal", verrs.Translate(utils.Translator))
		}
		return utils.RespApi(c, "bad", "Validasi gagal", err.Error())
	}

	cityID, err := uuid.Parse(*input.CityID)
	if err != nil {
		return utils.RespApi(c, "bad", "City ID tidak valid", nil)
	}

	instansi := models.Instansi{
		Image:  input.Image,
		Title:  input.Title,
		Slug:   input.Slug,
		CityID: cityID,
	}

	if input.ParentInstansiID != nil && *input.ParentInstansiID != "" {
		parentID, err := uuid.Parse(*input.ParentInstansiID)
		if err != nil {
			return utils.RespApi(c, "bad", "Parent Instansi ID tidak valid", nil)
		}
		instansi.ParentInstansiID = &parentID
	}

	if err := h.DB.Create(&instansi).Error; err != nil {
		return utils.RespApi(c, "ise", "Tidak dapat membuat Instansi", err.Error())
	}

	// Load relations
	h.DB.Preload("City.Province").Preload("ParentInstansi").First(&instansi, "id = ?", instansi.ID)

	return utils.RespApi(c, "ok", "Berhasil membuat data Instansi", instansi)
}

func (h *InstansiHandler) UpdateInstansiHandler(c *fiber.Ctx) error {
	idParam := c.Params("id")
	id, err := uuid.Parse(idParam)
	if err != nil {
		return utils.RespApi(c, "bad", "ID yang diberikan tidak valid", nil)
	}

	var instansi models.Instansi
	if err := h.DB.First(&instansi, "id = ?", id).Error; err != nil {
		return utils.RespApi(c, "ise", "Gagal Mendapatkan Instansi", err.Error())
	}

	var input InstansiHandlerInitialInput

	contentType := c.Get("Content-Type")
	if strings.Contains(contentType, "multipart/form-data") {
		// Handle multipart form data for file uploads
		title := c.FormValue("title")
		slug := c.FormValue("slug")
		cityID := c.FormValue("city_id")
		parentInstansiID := c.FormValue("parent_instansi_id")

		input = InstansiHandlerInitialInput{
			Title:  &title,
			Slug:   &slug,
			CityID: &cityID,
		}

		if parentInstansiID != "" {
			input.ParentInstansiID = &parentInstansiID
		}

		// Handle file upload
		if file, err := c.FormFile("image"); err == nil && file != nil {
			oldImagePath := ""
			if instansi.Image != nil {
				oldImagePath = *instansi.Image
			}

			filePath, err := utils.UpdateFile(c, oldImagePath, "image", "instansi")
			if err != nil {
				return utils.RespApi(c, "bad", "Gagal memperbarui image Instansi", err.Error())
			}
			input.Image = &filePath
		} else {
			// Jika tidak ada file image yang diupload, gunakan image yang lama
			input.Image = instansi.Image
		}
	} else {
		// Handle JSON data
		if err := c.BodyParser(&input); err != nil {
			return utils.RespApi(c, "bad", "Request Body tidak valid", err.Error())
		}
	}

	if err := utils.Validate.Struct(input); err != nil {
		if verrs, ok := err.(validator.ValidationErrors); ok {
			return utils.RespApi(c, "bad", "Validasi gagal", verrs.Translate(utils.Translator))
		}
		return utils.RespApi(c, "bad", "Validasi gagal", err.Error())
	}

	cityID, err := uuid.Parse(*input.CityID)
	if err != nil {
		return utils.RespApi(c, "bad", "City ID tidak valid", nil)
	}

	updates := map[string]interface{}{
		"image":   input.Image,
		"title":   input.Title,
		"slug":    input.Slug,
		"city_id": cityID,
	}

	if input.ParentInstansiID != nil && *input.ParentInstansiID != "" {
		parentID, err := uuid.Parse(*input.ParentInstansiID)
		if err != nil {
			return utils.RespApi(c, "bad", "Parent Instansi ID tidak valid", nil)
		}
		updates["parent_instansi_id"] = parentID
	} else {
		updates["parent_instansi_id"] = nil
	}

	if err := h.DB.Model(&instansi).Updates(updates).Error; err != nil {
		return utils.RespApi(c, "ise", "Gagal memperbarui data Instansi", err.Error())
	}

	// Ambil data terbaru
	if err := h.DB.Preload("City.Province").Preload("ParentInstansi").First(&instansi, "id = ?", id).Error; err != nil {
		return utils.RespApi(c, "ise", "Gagal mendapatkan data terbaru", err.Error())
	}

	return utils.RespApi(c, "ok", "Berhasil memperbarui data Instansi", instansi)
}

func (h *InstansiHandler) DeleteInstansiHandler(c *fiber.Ctx) error {
	idParam := c.Params("id")
	id, err := uuid.Parse(idParam)
	if err != nil {
		return utils.RespApi(c, "bad", "ID yang diberikan tidak valid", nil)
	}

	var instansi models.Instansi
	if err := h.DB.First(&instansi, "id = ?", id).Error; err != nil {
		return utils.RespApi(c, "ise", "Gagal Mendapatkan Instansi", err.Error())
	}

	// Hapus file terkait jika ada
	if instansi.Image != nil && *instansi.Image != "" {
		utils.DeleteFile(*instansi.Image)
	}

	if err := h.DB.Delete(&instansi).Error; err != nil {
		return utils.RespApi(c, "ise", "Gagal Menghapus Instansi", err.Error())
	}

	return utils.RespApi(c, "ok", "Berhasil Menghapus Instansi", nil)
}
