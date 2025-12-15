package models

import (
	"aldev/modules/global/models"

	"github.com/google/uuid"
)

type Instansi struct {
	models.BaseModel
	Image            *string    `json:"image,omitempty" gorm:"type:text;omitempty"`
	Title            *string    `json:"title" gorm:"type:varchar(255);not null"`
	Slug             *string    `json:"slug" gorm:"type:varchar(255);not null;unique;index"`
	CityID           uuid.UUID  `json:"city_id" gorm:"type:uuid;not null"`
	City             *City      `json:"city,omitempty" gorm:"foreignKey:CityID;references:ID"`
	ParentInstansiID *uuid.UUID `json:"parent_instansi_id,omitempty" gorm:"type:uuid;omitempty"`
	ParentInstansi   *Instansi  `json:"parent_instansi,omitempty" gorm:"foreignKey:ParentInstansiID;references:ID"`
}
