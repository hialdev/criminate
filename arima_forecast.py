import pandas as pd
import numpy as np
import warnings
from typing import List, Dict, Any, Tuple, Optional
import logging
from statsmodels.tsa.arima.model import ARIMA
from prophet import Prophet

warnings.filterwarnings('ignore')
logger = logging.getLogger(__name__)

def iqr_capping(values: np.ndarray) -> Tuple[np.ndarray, float, float]:
    """
    Apply IQR capping to handle outliers
    """
    q1 = np.percentile(values, 25)
    q3 = np.percentile(values, 75)
    iqr = q3 - q1
    lower = q1 - 1.5 * iqr
    upper = q3 + 1.5 * iqr
    capped = np.clip(values, lower, upper)
    return capped, lower, upper

def perform_grid_search(ts_values: np.ndarray) -> Tuple[Dict, float, float, Any]:
    """
    Perform grid search for ARIMA parameters (p, d, q) based on AIC
    Range: p=0-4, d=0-2, q=0-4
    """
    best_aic = float('inf')
    best_bic = float('inf')
    best_params = {"p": 0, "d": 0, "q": 0}
    best_model = None
    
    # Grid search ranges
    p_values = range(0, 3) # Reduced range for speed
    d_values = range(0, 2)
    q_values = range(0, 3)
    
    for p in p_values:
        for d in d_values:
            for q in q_values:
                # Skip if all are zero
                if p == 0 and d == 0 and q == 0:
                    continue
                    
                try:
                    model = ARIMA(ts_values, order=(p, d, q))
                    model_fit = model.fit()
                    
                    aic = model_fit.aic
                    if aic < best_aic:
                        best_aic = aic
                        best_bic = model_fit.bic
                        best_params = {"p": p, "d": d, "q": q}
                        best_model = model_fit
                except:
                    continue
                    
    return best_params, best_aic, best_bic, best_model

def calculate_mape(actual: np.ndarray, pred: np.ndarray) -> float:
    """
    Calculate Mean Absolute Percentage Error (MAPE).
    Handles division by zero by replacing zero actuals with a small epsilon.
    """
    actual, pred = np.array(actual), np.array(pred)
    epsilon = 1e-10
    actual_safe = np.where(actual == 0, epsilon, actual)
    return float(np.mean(np.abs((actual - pred) / actual_safe)) * 100)

def forecast_with_mixed_models(
    historical_data: List[Dict[str, Any]], 
    forecast_months: int,
    apply_iqr_capping: bool = False,
    log_transform: bool = False,
    method: str = "auto"
) -> Dict[str, Any]:
    """
    Generate forecast using specified method (ARIMA, Prophet, or SMA fallback for auto/sma cases).
    Supports Log Transformation and IQR Capping.
    """
    
    # 1. Prepare Data
    df = pd.DataFrame(historical_data)
    original_values = df['value'].values.astype(float)
    processed_values = original_values.copy()
    
    # Metadata for response
    scaler_min = None
    scaler_max = None
    aic = None
    bic = None
    best_params = {"p": 0, "d": 0, "q": 0, "method": method}
    
    # 2. Preprocessing: IQR Capping
    if apply_iqr_capping:
        logger.info("Applying IQR Capping...")
        processed_values, _, _ = iqr_capping(processed_values)

    # 3. Preprocessing: Log Transform
    if log_transform:
        logger.info("Applying Log Transformation...")
        # log1p handles inputs of 0 safely (log(1+x))
        processed_values = np.log1p(processed_values)

    forecast_values = []
    confidence_intervals = [] # List[Dict[lower, upper]]
    
    # In-sample predictions for evaluation
    in_sample_preds = []

    # 4. Modeling
    try:
        # Determine method if 'auto'
        selected_method = method.lower()
        if selected_method == "auto":
            if len(processed_values) >= 30:
                selected_method = "arima"
            else:
                selected_method = "sma"
        
        logger.info(f"Selected Method: {selected_method}")
        best_params["method"] = selected_method.upper()

        if selected_method == "prophet":
            # Prophet Implementation
            df_prophet = pd.DataFrame({
                'ds': pd.to_datetime([f"{r['year']}-{r['month']}-01" for r in historical_data]),
                'y': processed_values
            })
            
            m = Prophet(daily_seasonality=False, weekly_seasonality=False, yearly_seasonality=True)
            m.fit(df_prophet)
            
            future = m.make_future_dataframe(periods=forecast_months, freq='MS')
            forecast = m.predict(future)
            
            # Extract forecast
            forecast_values = forecast['yhat'].tail(forecast_months).values
            in_sample_preds = forecast['yhat'].iloc[:-forecast_months].values
            
            # Extract CI
            lower_conf = forecast['yhat_lower'].tail(forecast_months).values
            upper_conf = forecast['yhat_upper'].tail(forecast_months).values
            
        elif selected_method == "arima":
            # ARIMA Implementation
            params, aic_val, bic_val, model_fit = perform_grid_search(processed_values)
            
            if model_fit:
                best_params.update(params)
                aic = aic_val
                bic = bic_val
                
                # Forecast
                forecast_result = model_fit.get_forecast(steps=forecast_months)
                forecast_values = forecast_result.predicted_mean
                conf_int = forecast_result.conf_int(alpha=0.05)
                lower_conf = conf_int[:, 0]
                upper_conf = conf_int[:, 1]
                
                in_sample_preds = model_fit.fittedvalues
            else:
                raise ValueError("ARIMA Grid Search failed to find a suitable model")

        else: # SMA fallback
            # We treat this as a fallback if Python logic is forced to SMA.
            selected_method = "sma"
            best_params["method"] = "SMA (Python)"
            window_size = 3
            if len(processed_values) < window_size:
                window_size = len(processed_values)
                
            series = pd.Series(processed_values)
            # SMA Forecast: naive approach, project last SMA? Or rolling?
            # Usually SMA is just for next point. For multi-step, we might just assume flat or trend.
            # Simplified: Use last SMA value flat for all horizon
            last_sma = series.rolling(window=window_size).mean().iloc[-1]
            forecast_values = [last_sma] * forecast_months
            in_sample_preds = series.rolling(window=window_size).mean().fillna(method='bfill').values
            
            lower_conf = forecast_values # No CI for simple SMA here
            upper_conf = forecast_values

    except Exception as e:
        logger.error(f"Modeling failed: {str(e)}")
        raise ValueError(f"Modeling failed: {str(e)}")

    # 5. Inverse Transformation & Post-processing
    if log_transform:
        forecast_values = np.expm1(forecast_values)
        in_sample_preds = np.expm1(in_sample_preds)
        if 'lower_conf' in locals():
            lower_conf = np.expm1(lower_conf)
            upper_conf = np.expm1(upper_conf)
            
    # Ensure non-negative
    forecast_values = np.maximum(forecast_values, 0)
    in_sample_preds = np.maximum(in_sample_preds, 0)
    if 'lower_conf' in locals():
        lower_conf = np.maximum(lower_conf, 0)
        upper_conf = np.maximum(upper_conf, 0)

    # 6. Evaluation Metrics
    # Align lengths for metrics (Prophet/ARIMA fitted values match input length usually)
    # Truncate to min length comparing original vs preds
    min_len = min(len(original_values), len(in_sample_preds))
    actual_eval = original_values[-min_len:]
    pred_eval = in_sample_preds[-min_len:]
    
    mae = np.mean(np.abs(actual_eval - pred_eval))
    rmse = np.sqrt(np.mean((actual_eval - pred_eval) ** 2))
    mape = calculate_mape(actual_eval, pred_eval)

    # Format Ouptut
    forecast_points = []
    
    # Confidence Intervals formatted
    ci_list = []
    if 'lower_conf' in locals():
         for l, u in zip(lower_conf, upper_conf):
             ci_list.append({"lower": float(l), "upper": float(u)})
    
    last_year = df.iloc[-1]['year']
    last_month = df.iloc[-1]['month']
    month_names = ["", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
    
    for i in range(forecast_months):
        next_month = last_month + i + 1
        next_year = last_year
        while next_month > 12:
            next_month -= 12
            next_year += 1
            
        label = f"{month_names[next_month]} {next_year}"
        forecast_points.append({
            "year": next_year,
            "month": next_month,
            "value": round(float(forecast_values[i]), 2),
            "label": label
        })

    result = {
        "historical": historical_data,
        "forecast": forecast_points,
        "mae": round(float(mae), 2),
        "rmse": round(float(rmse), 2),
        "mape": round(float(mape), 2),
        "parameters": {
            **best_params,
            "window_size": len(historical_data),
            "data_points": len(historical_data),
            "forecast_points": forecast_months
        },
        "aic": round(float(aic), 2) if aic is not None else None,
        "bic": round(float(bic), 2) if bic is not None else None,
        "confidence_intervals": ci_list,
        "scaler_min": scaler_min,
        "scaler_max": scaler_max
    }
    
    return result
