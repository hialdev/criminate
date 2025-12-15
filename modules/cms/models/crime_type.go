package models

import (
	"aldev/modules/global/models"
)

type CrimeType struct {
	models.BaseModel
	Name *string `json:"name" gorm:"type:varchar(255);not null"`
}
