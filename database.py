"""
Database module for storing analysis results
"""
import sqlite3
import json
from datetime import datetime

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

class Database:
    def __init__(self, db_path='kaggle_analysis.db'):
        self.db_path = db_path
        self.init_database()
    
    def init_database(self):
        """Initialize database tables"""
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        
        # Create datasets table
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS datasets (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                filename TEXT NOT NULL,
                original_name TEXT NOT NULL,
                rows INTEGER,
                columns INTEGER,
                upload_time TIMESTAMP,
                analysis_time TIMESTAMP
            )
        ''')
        
        # Create analysis results table
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS analysis_results (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                dataset_id INTEGER,
                results_json TEXT,
                ai_insights_json TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (dataset_id) REFERENCES datasets (id)
            )
        ''')
        
        conn.commit()
        conn.close()
    
    def store_dataset_metadata(self, metadata):
        """Store dataset metadata"""
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        
        cursor.execute('''
            INSERT INTO datasets (filename, original_name, rows, columns, upload_time)
            VALUES (?, ?, ?, ?, ?)
        ''', (
            metadata['filename'],
            metadata['original_name'],
            metadata['rows'],
            metadata['columns'],
            metadata['upload_time']
        ))
        
        dataset_id = cursor.lastrowid
        conn.commit()
        conn.close()
        
        return dataset_id
    
    def store_analysis_results(self, dataset_id, results):
        """Store analysis results"""
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        
        cursor.execute('''
            INSERT INTO analysis_results (dataset_id, results_json, ai_insights_json)
            VALUES (?, ?, ?)
        ''', (
            dataset_id,
            json.dumps(results.get('analysis_results', {}), default=_json_serializer),
            json.dumps(results.get('ai_insights', {}), default=_json_serializer)
        ))
        
        # Update analysis time in datasets table
        cursor.execute('''
            UPDATE datasets 
            SET analysis_time = ?
            WHERE id = ?
        ''', (datetime.now().isoformat(), dataset_id))
        
        conn.commit()
        conn.close()
        
        return cursor.lastrowid
    
    def get_analysis_history(self, limit=10):
        """Get analysis history"""
        conn = sqlite3.connect(self.db_path)
        conn.row_factory = sqlite3.Row
        cursor = conn.cursor()
        
        cursor.execute('''
            SELECT d.*, ar.created_at as analysis_time
            FROM datasets d
            LEFT JOIN analysis_results ar ON d.id = ar.dataset_id
            ORDER BY d.upload_time DESC
            LIMIT ?
        ''', (limit,))
        
        results = cursor.fetchall()
        conn.close()
        
        return [dict(row) for row in results]