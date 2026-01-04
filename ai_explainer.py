"""
AI-powered explanation and recommendation module
"""
import openai
import json

class AIExplainer:
    def __init__(self, api_key=None):
        # In production, use environment variable for API key
        self.api_key = api_key or "your-openai-api-key"
        openai.api_key = self.api_key
    
    def generate_insights(self, df, analysis_results):
        """Generate AI-powered insights about the dataset"""
        
        # Prepare context for AI
        context = {
            'dataset_shape': df.shape,
            'columns': df.columns.tolist(),
            'dtypes': {col: str(dtype) for col, dtype in df.dtypes.items()},
            'missing_data_summary': analysis_results.get('missing_data', {}),
            'basic_stats': analysis_results.get('statistical_summary', {})
        }
        
        try:
            # Generate insights using OpenAI (simplified for demo)
            prompt = f"""
            Analyze this dataset with the following characteristics:
            - Shape: {context['dataset_shape']}
            - Columns: {', '.join(context['columns'])}
            - Missing data: {context['missing_data_summary'].get('total_missing_percentage', 0):.1f}% missing overall
            
            Provide:
            1. Key insights about the data quality
            2. Recommendations for data cleaning
            3. Suggestions for further analysis
            4. Potential business applications
            """
            
            # For demo purposes, returning mock insights
            # In production, uncomment the OpenAI API call
            
            # response = openai.ChatCompletion.create(
            #     model="gpt-3.5-turbo",
            #     messages=[
            #         {"role": "system", "content": "You are a data analysis expert."},
            #         {"role": "user", "content": prompt}
            #     ]
            # )
            # insights = response.choices[0].message.content
            
            insights = self._get_mock_insights(context)
            
            # Generate specific recommendations
            recommendations = self._generate_recommendations(df, analysis_results)
            
            return {
                'insights': insights,
                'recommendations': recommendations,
                'data_summary': self._create_data_summary(df)
            }
        
        except Exception as e:
            # Fallback to mock insights if AI service fails
            return self._get_fallback_insights(context)
    
    def _get_mock_insights(self, context):
        """Generate mock insights for demo purposes"""
        insights = f"""
        ## Dataset Analysis Insights
        
        ### Overview
        - Dataset contains {context['dataset_shape'][0]} rows and {context['dataset_shape'][1]} columns
        - {len([dtype for dtype in context['dtypes'].values() if 'int' in dtype or 'float' in dtype])} numeric columns detected
        - Missing data rate: {context['missing_data_summary'].get('total_missing_percentage', 0):.1f}%
        
        ### Key Observations
        1. **Data Quality**: The dataset appears to have reasonable quality with moderate missing values
        2. **Feature Distribution**: Consider normalizing numeric features for better analysis
        3. **Potential Issues**: Watch for outliers in numeric columns
        
        ### Recommendations
        - Impute missing values using appropriate strategies
        - Consider feature engineering for better insights
        - Validate data types to ensure consistency
        
        ### Business Applications
        - Suitable for predictive modeling with proper preprocessing
        - Can be used for trend analysis and pattern recognition
        - Potential for customer segmentation or anomaly detection
        """
        return insights
    
    def _get_fallback_insights(self, context):
        """Fallback insights when AI service is unavailable"""
        return {
            'insights': "AI insights service is currently unavailable. Please check your API configuration.",
            'recommendations': [],
            'data_summary': f"Dataset with {context['dataset_shape'][0]} rows and {context['dataset_shape'][1]} columns."
        }
    
    def _generate_recommendations(self, df, analysis_results):
        """Generate data-specific recommendations"""
        recommendations = []
        
        # Check for missing data
        missing_data = analysis_results.get('missing_data', {})
        if missing_data.get('total_missing_percentage', 0) > 5:
            recommendations.append({
                'type': 'data_cleaning',
                'priority': 'high',
                'title': 'Address Missing Values',
                'description': f"Dataset has {missing_data.get('total_missing_percentage', 0):.1f}% missing values. Consider imputation strategies.",
                'action': 'Use mean/median imputation for numeric columns or mode for categorical columns.'
            })
        
        # Check for outliers
        outliers = analysis_results.get('outlier_analysis', {})
        if outliers:
            recommendations.append({
                'type': 'analysis',
                'priority': 'medium',
                'title': 'Investigate Outliers',
                'description': f"Found potential outliers in {len(outliers)} columns.",
                'action': 'Review outlier detection results and decide on treatment strategy.'
            })
        
        # Check for data type inconsistencies
        column_analysis = analysis_results.get('column_analysis', {})
        for col, analysis in column_analysis.items():
            if analysis.get('missing_percentage', 0) > 20:
                recommendations.append({
                    'type': 'data_quality',
                    'priority': 'high',
                    'title': f'High Missing Rate in {col}',
                    'description': f"Column '{col}' has {analysis.get('missing_percentage', 0):.1f}% missing values.",
                    'action': 'Consider removing this column or using advanced imputation techniques.'
                })
        
        return recommendations[:5]  # Return top 5 recommendations
    
    def _create_data_summary(self, df):
        """Create a human-readable data summary"""
        numeric_cols = df.select_dtypes(include=['int64', 'float64']).columns.tolist()
        categorical_cols = df.select_dtypes(include=['object', 'category']).columns.tolist()
        
        summary = {
            'total_rows': len(df),
            'total_columns': len(df.columns),
            'numeric_columns': len(numeric_cols),
            'categorical_columns': len(categorical_cols),
            'memory_usage_mb': df.memory_usage(deep=True).sum() / (1024 * 1024),
            'sample_data': df.head(3).to_dict('records')
        }
        
        return summary