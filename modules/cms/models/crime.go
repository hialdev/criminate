package models

import (
	"aldev/modules/global/models"

	"github.com/google/uuid"
)

type Crime struct {
	models.BaseModel
	InstansiID  uuid.UUID  `json:"instansi_id" gorm:"type:uuid;not null"`
	Instansi    *Instansi  `json:"instansi,omitempty" gorm:"foreignKey:InstansiID;references:ID"`
	CrimeTypeID uuid.UUID  `json:"crime_type_id" gorm:"type:uuid;not null"`
	CrimeType   *CrimeType `json:"crime_type,omitempty" gorm:"foreignKey:CrimeTypeID;references:ID"`
	Count       *int       `json:"count" gorm:"type:int;not null"`
	Month       *int       `json:"month" gorm:"type:int;not null"`
	Year        *int       `json:"year" gorm:"type:int;not null"`
}
