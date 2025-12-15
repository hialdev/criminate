package models

import (
	"aldev/modules/global/models"

	"github.com/google/uuid"
)

type City struct {
	models.BaseModel
	Name       *string   `json:"name" gorm:"type:varchar(255);not null"`
	ProvinceID uuid.UUID `json:"province_id" gorm:"type:uuid;not null"`
	Province   *Province `json:"province,omitempty" gorm:"foreignKey:ProvinceID;references:ID"`
}
