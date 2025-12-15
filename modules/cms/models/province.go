package models

import (
	"aldev/modules/global/models"
)

type Province struct {
	models.BaseModel
	Name *string `json:"name" gorm:"type:varchar(255);not null"`
}
