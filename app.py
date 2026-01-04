"""
Main Flask application for Kaggle Dataset Analyzer
"""
from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
import os
import json
import pandas as pd
from datetime import datetime
from data_processor import DataProcessor
from ai_explainer import AIExplainer
from database import Database, _json_serializer

app = Flask(__name__)
CORS(app)

# Configuration
app.config['UPLOAD_FOLDER'] = 'uploads'
app.config['MAX_CONTENT_LENGTH'] = 200 * 1024 * 1024  # 200MB max
app.config['DATABASE'] = 'kaggle_analysis.db'

# Initialize components
db = Database(app.config['DATABASE'])
data_processor = DataProcessor()
ai_explainer = AIExplainer()

# Ensure upload directory exists
os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)

@app.route('/')
def serve_frontend():
    """Serve the frontend application"""
    return send_from_directory('template', 'index.html')

@app.route('/<path:path>')
def serve_static(path):
    """Serve static files"""
    # Do not intercept API routes; let API endpoints handle them
    if path.startswith('api/'):
        return jsonify({'error': 'Not found'}), 404
    return send_from_directory('template', path)

@app.route('/api/upload', methods=['POST'])
def upload_dataset():
    """Handle dataset upload"""
    try:
        if 'file' not in request.files:
            return jsonify({'error': 'No file provided'}), 400
        
        file = request.files['file']
        if file.filename == '':
            return jsonify({'error': 'No file selected'}), 400
        
        if not file.filename.endswith('.csv'):
            return jsonify({'error': 'Only CSV files are supported'}), 400
        
        # Save file
        filename = f"{datetime.now().strftime('%Y%m%d_%H%M%S')}_{file.filename}"
        filepath = os.path.join(app.config['UPLOAD_FOLDER'], filename)
        file.save(filepath)
        
        # Process dataset
        df = pd.read_csv(filepath)
        
        # Store in database
        dataset_id = db.store_dataset_metadata({
            'filename': filename,
            'original_name': file.filename,
            'rows': len(df),
            'columns': len(df.columns),
            'upload_time': datetime.now().isoformat()
        })
        
        return jsonify({
            'success': True,
            'dataset_id': dataset_id,
            'filename': filename,
            'rows': len(df),
            'columns': len(df.columns),
            'columns_list': list(df.columns)
        })
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/analyze', methods=['POST'])
def analyze_dataset():
    """Analyze dataset and generate insights"""
    try:
        data = request.json
        dataset_id = data.get('dataset_id')
        filename = data.get('filename')
        
        filepath = os.path.join(app.config['UPLOAD_FOLDER'], filename)
        df = pd.read_csv(filepath)
        
        # Perform analysis
        analysis_results = data_processor.analyze_dataset(df)
        
        # Generate AI explanations
        ai_insights = ai_explainer.generate_insights(df, analysis_results)
        
        # Store analysis results (DB serializer handles numpy/pandas)
        db.store_analysis_results(dataset_id, {
            'analysis_results': analysis_results,
            'ai_insights': ai_insights,
            'timestamp': datetime.now().isoformat()
        })

        # Convert results to JSON-safe native types for the Flask response
        analysis_safe = json.loads(json.dumps(analysis_results, default=_json_serializer))
        ai_insights_safe = json.loads(json.dumps(ai_insights, default=_json_serializer))

        return jsonify({
            'success': True,
            'analysis': analysis_safe,
            'ai_insights': ai_insights_safe
        })
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/visualizations', methods=['POST'])
def generate_visualizations():
    """Generate visualization data"""
    try:
        data = request.json
        filename = data.get('filename')
        columns = data.get('columns', [])
        chart_type = data.get('chart_type', 'auto')
        
        filepath = os.path.join(app.config['UPLOAD_FOLDER'], filename)
        df = pd.read_csv(filepath)
        
        # Generate visualization data
        viz_data = data_processor.generate_visualizations(df, columns, chart_type)

        viz_safe = json.loads(json.dumps(viz_data, default=_json_serializer))

        return jsonify({
            'success': True,
            'visualizations': viz_safe
        })
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/data-quality', methods=['POST'])
def calculate_data_quality():
    """Calculate data quality scores"""
    try:
        data = request.json
        filename = data.get('filename')
        
        filepath = os.path.join(app.config['UPLOAD_FOLDER'], filename)
        df = pd.read_csv(filepath)
        
        # Calculate data quality scores
        dqs_scores = data_processor.calculate_data_quality_scores(df)

        dqs_safe = json.loads(json.dumps(dqs_scores, default=_json_serializer))

        return jsonify({
            'success': True,
            'data_quality': dqs_safe
        })
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/history', methods=['GET'])
def get_analysis_history():
    """Get analysis history"""
    try:
        history = db.get_analysis_history()
        return jsonify({
            'success': True,
            'history': history
        })
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500

def _json_serializer(o):
    """Convert numpy/pandas scalars and datetimes to JSON-serializable Python types."""
    try:
        import numpy as _np
    except Exception:
        _np = None
    try:
        import pandas as _pd
    except Exception:
        _pd = None

    if _np is not None:
        if isinstance(o, (_np.integer, _np.floating, _np.bool_)):
            return o.item()
        if isinstance(o, _np.ndarray):
            return o.tolist()
    if _pd is not None and isinstance(o, _pd.Timestamp):
        return o.isoformat()
    if hasattr(o, 'isoformat'):
        try:
            return o.isoformat()
        except Exception:
            pass
    if hasattr(o, 'item'):
        try:
            return o.item()
        except Exception:
            pass
    return str(o)

if __name__ == '__main__':
    app.run(debug=True, port=5000)