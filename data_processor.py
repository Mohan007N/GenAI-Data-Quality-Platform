"""
Data processing and analysis module
"""
import pandas as pd
import numpy as np
from datetime import datetime
import json

class DataProcessor:
    def __init__(self):
        self.numeric_agg_funcs = ['mean', 'median', 'min', 'max', 'std', 'count']
    
    def analyze_dataset(self, df):
        """Perform comprehensive dataset analysis"""
        analysis = {
            'basic_info': self._get_basic_info(df),
            'column_analysis': self._analyze_columns(df),
            'correlation_matrix': self._calculate_correlations(df),
            'missing_data': self._analyze_missing_data(df),
            'outlier_analysis': self._detect_outliers(df),
            'statistical_summary': self._statistical_summary(df)
        }
        return analysis
    
    def _get_basic_info(self, df):
        """Get basic dataset information"""
        return {
            'shape': df.shape,
            'memory_usage': df.memory_usage(deep=True).sum(),
            'dtypes': {col: str(dtype) for col, dtype in df.dtypes.items()}
        }
    
    def _analyze_columns(self, df):
        """Analyze each column in the dataset"""
        column_analysis = {}
        
        for column in df.columns:
            col_data = df[column]
            col_type = str(col_data.dtype)
            
            analysis = {
                'type': col_type,
                'unique_values': int(col_data.nunique()),
                'missing_values': int(col_data.isnull().sum()),
                'missing_percentage': float((col_data.isnull().sum() / len(df)) * 100)
            }
            
            if np.issubdtype(col_data.dtype, np.number):
                analysis.update({
                    'mean': float(col_data.mean()),
                    'median': float(col_data.median()),
                    'std': float(col_data.std()),
                    'min': float(col_data.min()),
                    'max': float(col_data.max()),
                    'skew': float(col_data.skew()),
                    'kurtosis': float(col_data.kurtosis())
                })
            else:
                analysis.update({
                    'top_values': col_data.value_counts().head(5).to_dict(),
                    'value_counts': int(len(col_data.value_counts()))
                })
            
            column_analysis[column] = analysis
        
        return column_analysis
    
    def _calculate_correlations(self, df):
        """Calculate correlation matrix for numeric columns"""
        numeric_df = df.select_dtypes(include=[np.number])
        if not numeric_df.empty:
            corr_matrix = numeric_df.corr()
            # Convert to list for JSON serialization
            return {
                'columns': corr_matrix.columns.tolist(),
                'matrix': corr_matrix.values.tolist()
            }
        return {}
    
    def _analyze_missing_data(self, df):
        """Analyze missing data patterns"""
        missing_data = df.isnull().sum()
        missing_percentage = (missing_data / len(df)) * 100
        
        return {
            'missing_counts': missing_data.to_dict(),
            'missing_percentages': missing_percentage.to_dict(),
            'total_missing': int(missing_data.sum()),
            'total_missing_percentage': float(missing_percentage.sum() / len(df.columns))
        }
    
    def _detect_outliers(self, df):
        """Detect outliers using IQR method"""
        outliers = {}
        numeric_cols = df.select_dtypes(include=[np.number]).columns
        
        for col in numeric_cols:
            Q1 = df[col].quantile(0.25)
            Q3 = df[col].quantile(0.75)
            IQR = Q3 - Q1
            
            lower_bound = Q1 - 1.5 * IQR
            upper_bound = Q3 + 1.5 * IQR
            
            outlier_mask = (df[col] < lower_bound) | (df[col] > upper_bound)
            outlier_count = int(outlier_mask.sum())
            
            if outlier_count > 0:
                outliers[col] = {
                    'count': outlier_count,
                    'percentage': float((outlier_count / len(df)) * 100),
                    'lower_bound': float(lower_bound),
                    'upper_bound': float(upper_bound)
                }
        
        return outliers
    
    def _statistical_summary(self, df):
        """Generate statistical summary"""
        return df.describe().to_dict()
    
    def generate_visualizations(self, df, columns=None, chart_type='auto'):
        """Generate data for visualizations"""
        viz_data = {}
        # precompute outliers to include counts per column
        outliers_summary = self._detect_outliers(df)

        if columns is None:
            columns = df.columns.tolist()
        
        # Auto-detect chart types
        for column in columns:
            if column in df.columns:
                col_data = df[column]
                
                if np.issubdtype(col_data.dtype, np.number):
                    # For numeric columns
                    viz_data[column] = {
                        'histogram': self._create_histogram_data(col_data),
                        'boxplot': self._create_boxplot_data(col_data),
                        'outlier_count': outliers_summary.get(column, {}).get('count', 0),
                        'type': 'numeric'
                    }
                else:
                    # For categorical columns
                    viz_data[column] = {
                        'bar_chart': self._create_barchart_data(col_data),
                        'pie_chart': self._create_piechart_data(col_data),
                        'type': 'categorical'
                    }
        
        # Generate correlation heatmap data
        numeric_df = df.select_dtypes(include=[np.number])
        if len(numeric_df.columns) > 1:
            viz_data['correlation_heatmap'] = self._create_correlation_heatmap(numeric_df)
        
        return viz_data
    
    def _create_histogram_data(self, data):
        """Create histogram data"""
        hist, bins = np.histogram(data.dropna(), bins='auto')
        return {
            'values': hist.tolist(),
            'bins': bins.tolist(),
            'labels': [f"{bins[i]:.2f}-{bins[i+1]:.2f}" for i in range(len(bins)-1)]
        }
    
    def _create_boxplot_data(self, data):
        """Create boxplot data"""
        return {
            'min': float(data.min()),
            'q1': float(data.quantile(0.25)),
            'median': float(data.median()),
            'q3': float(data.quantile(0.75)),
            'max': float(data.max()),
            'outliers': data[(data < data.quantile(0.25) - 1.5*(data.quantile(0.75)-data.quantile(0.25))) | 
                            (data > data.quantile(0.75) + 1.5*(data.quantile(0.75)-data.quantile(0.25)))].tolist()
        }
    
    def _create_barchart_data(self, data):
        """Create bar chart data for categorical columns"""
        value_counts = data.value_counts().head(10)
        return {
            'labels': value_counts.index.tolist(),
            'values': value_counts.values.tolist()
        }
    
    def _create_piechart_data(self, data):
        """Create pie chart data for categorical columns"""
        value_counts = data.value_counts().head(5)
        return {
            'labels': value_counts.index.tolist(),
            'values': value_counts.values.tolist()
        }
    
    def _create_correlation_heatmap(self, df):
        """Create correlation matrix for heatmap"""
        corr_matrix = df.corr()
        return {
            'columns': corr_matrix.columns.tolist(),
            'matrix': corr_matrix.values.tolist()
        }
    
    def calculate_data_quality_scores(self, df):
        """Calculate Data Quality Scores (DQS)"""
        
        def calculate_completeness(df):
            """Calculate completeness score"""
            total_cells = df.size
            missing_cells = df.isnull().sum().sum()
            completeness = ((total_cells - missing_cells) / total_cells) * 100
            return min(completeness, 100)
        
        def calculate_accuracy(df):
            """Calculate accuracy score (simplified)"""
            # In real implementation, this would use domain-specific rules
            # For now, we'll use a combination of data validation checks
            
            accuracy_score = 85  # Base score
            numeric_cols = df.select_dtypes(include=[np.number]).columns
            
            for col in numeric_cols:
                # Check for impossible values (e.g., age should be >0 and reasonable)
                if 'age' in col.lower():
                    invalid_age = (df[col] <= 0) | (df[col] > 120)
                    accuracy_score -= (invalid_age.sum() / len(df)) * 10
                
                # Check for outliers (extreme values)
                Q1 = df[col].quantile(0.25)
                Q3 = df[col].quantile(0.75)
                IQR = Q3 - Q1
                extreme_outliers = (df[col] < Q1 - 3*IQR) | (df[col] > Q3 + 3*IQR)
                accuracy_score -= (extreme_outliers.sum() / len(df)) * 5
            
            return min(max(accuracy_score, 0), 100)
        
        def calculate_validity(df):
            """Calculate validity score based on data type consistency"""
            validity_score = 80  # Base score
            
            for col in df.columns:
                col_data = df[col].dropna()
                if len(col_data) > 0:
                    # Check type consistency
                    expected_type = str(df[col].dtype)
                    
                    if expected_type.startswith('int') or expected_type.startswith('float'):
                        # Check if all values are numeric
                        non_numeric = pd.to_numeric(col_data, errors='coerce').isna().sum()
                        validity_score -= (non_numeric / len(df)) * 20
            
            return min(max(validity_score, 0), 100)
        
        def calculate_timeliness(df):
            """Calculate timeliness score (check for recent data)"""
            timeliness_score = 70  # Base score
            
            # Check for date columns
            date_cols = [col for col in df.columns if 'date' in col.lower() or 'time' in col.lower()]
            
            if date_cols:
                for col in date_cols:
                    try:
                        # Try to parse dates
                        dates = pd.to_datetime(df[col], errors='coerce')
                        valid_dates = dates.dropna()
                        
                        if len(valid_dates) > 0:
                            # Calculate how recent the data is
                            latest_date = valid_dates.max()
                            current_date = pd.Timestamp.now()
                            
                            # If data is within last year, score is higher
                            days_diff = (current_date - latest_date).days
                            if days_diff < 365:
                                timeliness_score = 90
                            elif days_diff < 730:
                                timeliness_score = 75
                            else:
                                timeliness_score = 60
                    except:
                        pass
            
            return min(max(timeliness_score, 0), 100)
        
        # Calculate individual scores
        completeness = calculate_completeness(df)
        accuracy = calculate_accuracy(df)
        validity = calculate_validity(df)
        timeliness = calculate_timeliness(df)
        
        # Calculate overall score (weighted average)
        weights = {'completeness': 0.25, 'accuracy': 0.35, 'validity': 0.25, 'timeliness': 0.15}
        overall_score = (
            completeness * weights['completeness'] +
            accuracy * weights['accuracy'] +
            validity * weights['validity'] +
            timeliness * weights['timeliness']
        )
        
        return {
            'completeness': {
                'score': completeness,
                'status': '🟢' if completeness >= 80 else '🟡' if completeness >= 60 else '🔴'
            },
            'accuracy': {
                'score': accuracy,
                'status': '🟢' if accuracy >= 80 else '🟡' if accuracy >= 60 else '🔴'
            },
            'validity': {
                'score': validity,
                'status': '🟢' if validity >= 80 else '🟡' if validity >= 60 else '🔴'
            },
            'timeliness': {
                'score': timeliness,
                'status': '🟢' if timeliness >= 80 else '🟡' if timeliness >= 60 else '🔴'
            },
            'overall': {
                'score': overall_score,
                'status': '🟢' if overall_score >= 80 else '🟡' if overall_score >= 60 else '🔴'
            }
        }