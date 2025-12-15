package routes

import (
	"aldev/modules/cms/handlers"
	"aldev/routes/middlewares"

	"github.com/gofiber/fiber/v2"
	"gorm.io/gorm"
)

func SetupCMSRoutes(app *fiber.App, db *gorm.DB) {
	api := app.Group("/api")

	set_group := handlers.NewSettingGroupHandler(db)
	sgroup := api.Group("/setting-groups")
	sgroup.Use(middlewares.JWTProtected())
	sgroup.Use(middlewares.DoACL("Read Setting")).Get("/", set_group.GetAllSettingGroups)
	sgroup.Use(middlewares.DoACL("Read Setting")).Get("/:id", set_group.GetSettingGroup)
	sgroup.Use(middlewares.DoACL("Add Setting")).Post("/", set_group.CreateSettingGroup)
	sgroup.Use(middlewares.DoACL("Update Setting")).Patch("/:id", set_group.UpdateSettingGroup)
	sgroup.Use(middlewares.DoACL("Delete Setting")).Delete("/:id", set_group.DeleteSettingGroup)

	settings := handlers.NewSettingHandler(db)
	setting := api.Group("/settings")
	setting.Get("/key/:key", settings.GetSettingByKey)
	setting.Use(middlewares.JWTProtected())
	setting.Use(middlewares.DoACL("Add Setting")).Post("/", settings.AddSetting)
	setting.Use(middlewares.DoACL("Update Setting")).Post("/:id/value", settings.ValueSetting)
	setting.Use(middlewares.DoACL("Update Setting")).Patch("/:id", settings.UpdateSetting)
	setting.Use(middlewares.DoACL("Read Setting")).Get("/:id", settings.GetSetting)
	setting.Use(middlewares.DoACL("Delete Setting")).Delete("/:id", settings.DeleteSetting)

	// Example Rich Handler routes
	exampleRichs := handlers.NewExampleRichHandler(db)
	exampleRich := api.Group("/example-rich")
	exampleRich.Use(middlewares.JWTProtected())
	exampleRich.Use(middlewares.DoACL("Read ExampleRich")).Get("/", exampleRichs.GetAllExampleRichHandlers)
	exampleRich.Use(middlewares.DoACL("Read ExampleRich")).Get("/:id", exampleRichs.GetExampleRichHandler)
	exampleRich.Use(middlewares.DoACL("Add ExampleRich")).Post("/", exampleRichs.AddExampleRichHandler)
	exampleRich.Use(middlewares.DoACL("Update ExampleRich")).Post("/:id", exampleRichs.UpdateExampleRichHandler)
	exampleRich.Use(middlewares.DoACL("Delete ExampleRich")).Delete("/:id", exampleRichs.DeleteExampleRichHandler)

	// Province Handler routes
	provinces := handlers.NewProvinceHandler(db)
	province := api.Group("/provinces")
	province.Use(middlewares.JWTProtected())
	province.Use(middlewares.DoACL("Read Province")).Get("/", provinces.GetAllProvinceHandlers)
	province.Use(middlewares.DoACL("Read Province")).Get("/:id", provinces.GetProvinceHandler)
	province.Use(middlewares.DoACL("Add Province")).Post("/", provinces.AddProvinceHandler)
	province.Use(middlewares.DoACL("Update Province")).Post("/:id", provinces.UpdateProvinceHandler)
	province.Use(middlewares.DoACL("Delete Province")).Delete("/:id", provinces.DeleteProvinceHandler)

	// City Handler routes
	cities := handlers.NewCityHandler(db)
	city := api.Group("/cities")
	city.Use(middlewares.JWTProtected())
	city.Use(middlewares.DoACL("Read City")).Get("/", cities.GetAllCityHandlers)
	city.Use(middlewares.DoACL("Read City")).Get("/:id", cities.GetCityHandler)
	city.Use(middlewares.DoACL("Add City")).Post("/", cities.AddCityHandler)
	city.Use(middlewares.DoACL("Update City")).Post("/:id", cities.UpdateCityHandler)
	city.Use(middlewares.DoACL("Delete City")).Delete("/:id", cities.DeleteCityHandler)

	// Instansi Handler routes
	instansis := handlers.NewInstansiHandler(db)
	instansi := api.Group("/instansis")
	instansi.Use(middlewares.JWTProtected())
	instansi.Use(middlewares.DoACL("Read Instansi")).Get("/", instansis.GetAllInstansiHandlers)
	instansi.Use(middlewares.DoACL("Read Instansi")).Get("/:id", instansis.GetInstansiHandler)
	instansi.Use(middlewares.DoACL("Add Instansi")).Post("/", instansis.AddInstansiHandler)
	instansi.Use(middlewares.DoACL("Update Instansi")).Post("/:id", instansis.UpdateInstansiHandler)
	instansi.Use(middlewares.DoACL("Delete Instansi")).Delete("/:id", instansis.DeleteInstansiHandler)

	// Crime Type Handler routes
	crimeTypes := handlers.NewCrimeTypeHandler(db)
	crimeType := api.Group("/crime-types")
	crimeType.Use(middlewares.JWTProtected())
	crimeType.Use(middlewares.DoACL("Read CrimeType")).Get("/", crimeTypes.GetAllCrimeTypeHandlers)
	crimeType.Use(middlewares.DoACL("Read CrimeType")).Get("/:id", crimeTypes.GetCrimeTypeHandler)
	crimeType.Use(middlewares.DoACL("Add CrimeType")).Post("/", crimeTypes.AddCrimeTypeHandler)
	crimeType.Use(middlewares.DoACL("Update CrimeType")).Post("/:id", crimeTypes.UpdateCrimeTypeHandler)
	crimeType.Use(middlewares.DoACL("Delete CrimeType")).Delete("/:id", crimeTypes.DeleteCrimeTypeHandler)

	// Crime Handler routes
	crimes := handlers.NewCrimeHandler(db)
	crime := api.Group("/crimes")
	crime.Use(middlewares.JWTProtected())
	crime.Use(middlewares.DoACL("Read Crime")).Get("/", crimes.GetAllCrimeHandlers)
	crime.Use(middlewares.DoACL("Read Crime")).Get("/:id", crimes.GetCrimeHandler)
	crime.Use(middlewares.DoACL("Add Crime")).Post("/", crimes.AddCrimeHandler)
	crime.Use(middlewares.DoACL("Update Crime")).Post("/:id", crimes.UpdateCrimeHandler)
	crime.Use(middlewares.DoACL("Delete Crime")).Delete("/:id", crimes.DeleteCrimeHandler)

	// Forecast Handler routes
	forecasts := handlers.NewForecastHandler(db)
	forecast := api.Group("/forecast")
	forecast.Use(middlewares.JWTProtected())
	forecast.Use(middlewares.DoACL("Read Crime")).Get("/", forecasts.GetForecastHandler)

	// Geospatial Handler routes (No ACL for now, just authenticated)
	geospasial := handlers.NewGeospasialHandler(db)
	geo := api.Group("/geospasial")
	geo.Use(middlewares.JWTProtected())
	geo.Get("/", geospasial.GetGeospasialData)
}
