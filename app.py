from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from typing import List, Dict, Optional, Any
import logging
from arima_forecast import forecast_with_mixed_models

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(
    title="Crime Forecasting Service",
    description="Advanced forecasting API with ARIMA, Prophet, and Log Transform",
    version="1.1.0"
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Request/Response Models
class TimeSeriesPoint(BaseModel):
    year: int
    month: int
    value: float
    label: str

class ForecastRequest(BaseModel):
    historical_data: List[TimeSeriesPoint] = Field(..., min_items=1)
    forecast_months: int = Field(12, ge=1, le=36)
    apply_iqr_capping: bool = False
    log_transform: bool = False
    method: str = "auto"

class ARIMAParameters(BaseModel):
    p: int = 0
    d: int = 0
    q: int = 0
    method: str = "ARIMA"
    window_size: Optional[int] = None
    data_points: Optional[int] = None
    forecast_points: Optional[int] = None

class ForecastResponse(BaseModel):
    historical: List[TimeSeriesPoint]
    forecast: List[TimeSeriesPoint]
    mae: float
    rmse: float
    mape: float
    parameters: Dict[str, Any]
    aic: Optional[float] = None
    bic: Optional[float] = None
    confidence_intervals: Optional[List[Dict[str, float]]] = None
    scaler_min: Optional[float] = None
    scaler_max: Optional[float] = None

@app.get("/")
def read_root():
    return {
        "service": "Crime Forecasting API",
        "version": "1.1.0",
        "status": "running"
    }

@app.get("/health")
def health_check():
    return {"status": "healthy"}

@app.post("/forecast", response_model=ForecastResponse)
async def create_forecast(request: ForecastRequest):
    """
    Generate crime forecast using mixed models (ARIMA or Prophet).
    """
    try:
        logger.info(f"Received forecast request: method={request.method}, logs={request.log_transform}")
        logger.info(f"Historical data points: {len(request.historical_data)}")

        # Call forecasting function
        result = forecast_with_mixed_models(
            historical_data=[point.dict() for point in request.historical_data],
            forecast_months=request.forecast_months,
            apply_iqr_capping=request.apply_iqr_capping,
            log_transform=request.log_transform,
            method=request.method
        )
        
        logger.info(f"Forecast success. Method: {result['parameters'].get('method')}, MAE: {result['mae']}, MAPE: {result['mape']}")
        
        return result
        
    except ValueError as e:
        logger.error(f"Validation error: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Forecasting error: {str(e)}")
        raise HTTPException(
            status_code=500,
            detail=f"Error generating forecast: {str(e)}"
        )

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8888)
