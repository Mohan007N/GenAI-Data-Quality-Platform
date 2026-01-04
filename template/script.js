// Global variables
let currentDataset = null;
let currentAnalysis = null;
let currentData = null;
let charts = {};
let currentPage = 1;
const pageSize = 50;

// API Configuration
const API_BASE_URL = 'http://localhost:5000/api';

// Initialize on page load
document.addEventListener('DOMContentLoaded', function() {
    // Set up file upload
    setupFileUpload();
    
    // Load analysis history
    loadAnalysisHistory();
    
    // Initialize event listeners
    document.getElementById('fileInput').addEventListener('change', handleFileSelect);
    document.getElementById('prevPage').addEventListener('click', () => changePage(-1));
    document.getElementById('nextPage').addEventListener('click', () => changePage(1));
    document.getElementById('dataSearch').addEventListener('input', filterDataTable);
    
    // Initialize placeholder charts
    initializePlaceholderCharts();
});

// Set up drag and drop for file upload
function setupFileUpload() {
    const uploadArea = document.getElementById('uploadArea');
    const fileInput = document.getElementById('fileInput');
    
    uploadArea.addEventListener('click', () => fileInput.click());
    
    uploadArea.addEventListener('dragover', (e) => {
        e.preventDefault();
        uploadArea.style.borderColor = '#4285f4';
        uploadArea.style.background = '#f0f7ff';
    });
    
    uploadArea.addEventListener('dragleave', () => {
        uploadArea.style.borderColor = '#dadce0';
        uploadArea.style.background = '#f8f9fa';
    });
    
    uploadArea.addEventListener('drop', (e) => {
        e.preventDefault();
        uploadArea.style.borderColor = '#dadce0';
        uploadArea.style.background = '#f8f9fa';
        
        if (e.dataTransfer.files.length) {
            fileInput.files = e.dataTransfer.files;
            handleFileSelect();
        }
    });
}

// Handle file selection
async function handleFileSelect() {
    const fileInput = document.getElementById('fileInput');
    const file = fileInput.files[0];
    
    if (!file) return;
    
    // Show upload progress
    document.getElementById('uploadProgress').style.display = 'block';
    updateProgress(0, 'Preparing upload...');
    
    // Validate file type
    if (!file.name.endsWith('.csv')) {
        showError('Please upload a CSV file');
        document.getElementById('uploadProgress').style.display = 'none';
        return;
    }
    
    // Create FormData
    const formData = new FormData();
    formData.append('file', file);
    
    try {
        // Upload file
        updateProgress(30, 'Uploading file...');
        const response = await fetch(`${API_BASE_URL}/upload`, {
            method: 'POST',
            body: formData
        });
        
        updateProgress(60, 'Processing dataset...');
        const result = await response.json();
        
        if (result.success) {
            updateProgress(100, 'Upload complete!');
            
            // Store dataset info
            currentDataset = result;
            
            // Update dataset info display
            document.getElementById('datasetInfo').style.display = 'block';
            document.getElementById('infoFilename').textContent = result.original_name;
            document.getElementById('infoRows').textContent = result.rows.toLocaleString();
            document.getElementById('infoColumns').textContent = result.columns;
            document.getElementById('infoStatus').textContent = 'Ready for analysis';
            document.getElementById('infoStatus').style.color = '#34a853';
            
            // Load sample data for preview
            await loadSampleData(result.filename);
            
            // Enable analyze button
            document.getElementById('analyzeBtn').disabled = false;
            
            // Hide progress after delay
            setTimeout(() => {
                document.getElementById('uploadProgress').style.display = 'none';
                document.getElementById('progressFill').style.width = '0%';
            }, 1000);
            
            // Update history
            loadAnalysisHistory();
            
        } else {
            throw new Error(result.error || 'Upload failed');
        }
        
    } catch (error) {
        showError(`Upload failed: ${error.message}`);
        document.getElementById('uploadProgress').style.display = 'none';
    }
}

// Update progress bar
function updateProgress(percent, text) {
    const progressFill = document.getElementById('progressFill');
    const progressText = document.getElementById('progressText');
    
    progressFill.style.width = `${percent}%`;
    progressText.textContent = text;
}

// Analyze dataset
async function analyzeDataset() {
    if (!currentDataset) {
        showError('Please upload a dataset first');
        return;
    }
    
    showLoading('Analyzing dataset...');
    
    try {
        // Step 1: Perform data quality analysis
        const dqsResponse = await fetch(`${API_BASE_URL}/data-quality`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                filename: currentDataset.filename
            })
        });
        
        const dqsResult = await dqsResponse.json();
        
        if (dqsResult.success) {
            updateDataQualityScores(dqsResult.data_quality);
        }
        
        // Step 2: Perform comprehensive analysis
        const analysisResponse = await fetch(`${API_BASE_URL}/analyze`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                dataset_id: currentDataset.dataset_id,
                filename: currentDataset.filename
            })
        });
        
        const analysisResult = await analysisResponse.json();
        
        if (analysisResult.success) {
            currentAnalysis = analysisResult;
            
            // Step 3: Generate visualizations
            const vizResponse = await fetch(`${API_BASE_URL}/visualizations`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    filename: currentDataset.filename,
                    chart_type: document.getElementById('chartType').value
                })
            });
            
            const vizResult = await vizResponse.json();
            
            if (vizResult.success) {
                // Update all visualizations
                updateVisualizations(vizResult.visualizations);
                
                // Update AI insights
                updateAIInsights(analysisResult.ai_insights);
                
                // Update recommendations
                updateRecommendations(analysisResult.ai_insights?.recommendations);
                
                // Update key statistics
                updateKeyStatistics(analysisResult.ai_insights?.data_summary);
            }
            
            hideLoading();
            
            // Switch to charts tab
            switchTab('charts');
            
            showNotification('Analysis completed successfully!', 'success');
            
        } else {
            throw new Error(analysisResult.error || 'Analysis failed');
        }
        
    } catch (error) {
        hideLoading();
        showError(`Analysis failed: ${error.message}`);
    }
}

// Update data quality scores
function updateDataQualityScores(dqs) {
    // Update overall score
    const overallScore = dqs.overall.score;
    document.getElementById('dqsScore').textContent = Math.round(overallScore);
    
    // Update circle progress
    const circumference = 2 * Math.PI * 54;
    const offset = circumference - (overallScore / 100) * circumference;
    document.getElementById('dqsCircle').style.strokeDashoffset = offset;
    
    // Update individual dimensions
    const dimensions = ['completeness', 'accuracy', 'validity', 'timeliness'];
    
    dimensions.forEach(dim => {
        const score = dqs[dim].score;
        const status = dqs[dim].status;
        
        // Update bar
        const bar = document.getElementById(`bar${dim.charAt(0).toUpperCase() + dim.slice(1)}`);
        bar.style.width = `${score}%`;
        
        // Update score text
        document.getElementById(`score${dim.charAt(0).toUpperCase() + dim.slice(1)}`).textContent = Math.round(score);
        
        // Update status indicator
        const statusEl = document.getElementById(`status${dim.charAt(0).toUpperCase() + dim.slice(1)}`);
        statusEl.textContent = status;
        
        // Set color based on status
        if (score >= 80) {
            bar.style.background = '#34a853';
            statusEl.style.color = '#34a853';
        } else if (score >= 60) {
            bar.style.background = '#fbbc05';
            statusEl.style.color = '#fbbc05';
        } else {
            bar.style.background = '#ea4335';
            statusEl.style.color = '#ea4335';
        }
    });
    
    // Set circle color based on overall score
    const circle = document.getElementById('dqsCircle');
    if (overallScore >= 80) {
        circle.style.stroke = '#34a853';
    } else if (overallScore >= 60) {
        circle.style.stroke = '#fbbc05';
    } else {
        circle.style.stroke = '#ea4335';
    }
}

// Update visualizations
function updateVisualizations(vizData) {
    // Destroy existing charts
    Object.values(charts).forEach(chart => {
        if (chart && chart.destroy) chart.destroy();
    });
    
    charts = {};
    
    // Create distribution chart
    createDistributionChart(vizData);
    
    // Create correlation chart
    createCorrelationChart(vizData);
    
    // Create missing data chart
    createMissingDataChart(vizData);
    
    // Create outlier chart
    createOutlierChart(vizData);
}

// Create distribution chart
function createDistributionChart(vizData) {
    const ctx = document.getElementById('distributionChart').getContext('2d');
    
    // Find first numeric column with histogram data
    let chartData = null;
    let chartLabel = 'Frequency';
    let selectedColumn = null;
    for (const [col, data] of Object.entries(vizData)) {
        if (data.type === 'numeric' && data.histogram) {
            chartData = data.histogram;
            selectedColumn = col;
            break;
        }
    }

    if (!chartData) return;

    // Respect chart type control (bar, line, histogram)
    const controlType = document.getElementById('chartType')?.value || 'auto';
    let chartType = 'bar';
    if (controlType === 'line') chartType = 'line';
    if (controlType === 'histogram' || controlType === 'auto') chartType = 'bar';

    charts.distribution = new Chart(ctx, {
        type: chartType,
        data: {
            labels: chartData.labels,
            datasets: [{
                label: `${selectedColumn || 'Distribution'} - ${chartLabel}`,
                data: chartData.values,
                backgroundColor: 'rgba(66, 133, 244, 0.7)',
                borderColor: 'rgba(66, 133, 244, 1)',
                borderWidth: 1,
                fill: false
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: { mode: 'index', intersect: false }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    title: { display: true, text: 'Frequency' }
                },
                x: { title: { display: true, text: 'Value Range' } }
            }
        }
    });
}

// Create correlation chart
function createCorrelationChart(vizData) {
    const ctx = document.getElementById('correlationChart').getContext('2d');
    
    if (!vizData.correlation_heatmap) return;
    
    const corrData = vizData.correlation_heatmap;
    
    charts.correlation = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: corrData.columns,
            datasets: corrData.columns.map((col, i) => ({
                label: col,
                data: corrData.matrix[i],
                backgroundColor: `rgba(${66 + i * 30}, ${133 - i * 20}, ${244 - i * 40}, 0.7)`
            }))
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            return `${context.dataset.label}: ${context.raw.toFixed(3)}`;
                        }
                    }
                }
            },
            scales: {
                x: {
                    title: {
                        display: true,
                        text: 'Variables'
                    }
                },
                y: {
                    title: {
                        display: true,
                        text: 'Correlation Coefficient'
                    },
                    min: -1,
                    max: 1
                }
            }
        }
    });
}

// Create missing data chart
function createMissingDataChart(vizData) {
    const ctx = document.getElementById('missingDataChart').getContext('2d');
    
    // This would use actual missing data from analysis
    // For now, create a sample chart
    charts.missing = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: ['Complete Data', 'Missing Data'],
            datasets: [{
                data: [85, 15], // Sample data
                backgroundColor: ['#34a853', '#ea4335'],
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom'
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            return `${context.label}: ${context.raw}%`;
                        }
                    }
                }
            }
        }
    });
}

// Create outlier chart
function createOutlierChart(vizData) {
    const ctx = document.getElementById('outlierChart').getContext('2d');
    // Build outlier counts per numeric column
    const labels = [];
    const values = [];

    for (const [col, data] of Object.entries(vizData)) {
        if (data.type === 'numeric') {
            labels.push(col);
            values.push(data.outlier_count || 0);
        }
    }

    if (labels.length === 0) return;

    charts.outlier = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [{
                label: 'Outlier Count',
                data: values,
                backgroundColor: 'rgba(251, 188, 5, 0.7)',
                borderColor: 'rgba(251, 188, 5, 1)',
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: { y: { beginAtZero: true, title: { display: true, text: 'Count' } } }
        }
    });
        // If user requested boxplot and the plugin is available, render boxplot
        const controlType = document.getElementById('chartType')?.value || 'auto';
        let canBoxplot = false;
        try { canBoxplot = !!Chart && !!Chart.controllers && (Chart.controllers.boxplot || Chart.controllers.boxAndViolin); } catch(e) { canBoxplot = false; }

        if (controlType === 'boxplot' && canBoxplot) {
            // Find first numeric column with boxplot data
            let selected = null;
            for (const [col, data] of Object.entries(vizData)) {
                if (data.type === 'numeric' && data.boxplot) { selected = { col, box: data.boxplot }; break; }
            }
            if (!selected) return;

            const boxData = selected.box;
            const dataset = [{
                min: boxData.min,
                q1: boxData.q1,
                median: boxData.median,
                q3: boxData.q3,
                max: boxData.max,
                outliers: (boxData.outliers || []).map(v => parseFloat(v))
            }];

            charts.outlier = new Chart(ctx, {
                type: 'boxplot',
                data: {
                    labels: [selected.col],
                    datasets: [{ label: 'Distribution', backgroundColor: 'rgba(251,188,5,0.4)', borderColor: 'rgba(251,188,5,1)', data: dataset }]
                },
                options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }
            });
            return;
        }

        // Fallback: bar chart showing outlier counts per numeric column
        const labels = [];
        const values = [];
        for (const [col, data] of Object.entries(vizData)) {
            if (data.type === 'numeric') { labels.push(col); values.push(data.outlier_count || 0); }
        }
        if (labels.length === 0) return;

        charts.outlier = new Chart(ctx, {
            type: 'bar',
            data: { labels: labels, datasets: [{ label: 'Outlier Count', data: values, backgroundColor: 'rgba(251, 188, 5, 0.7)', borderColor: 'rgba(251, 188, 5, 1)', borderWidth: 1 }] },
            options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, title: { display: true, text: 'Count' } } } }
        });
}

// Update AI insights
function updateAIInsights(insights) {
    const insightsContainer = document.getElementById('aiInsights');
    
    if (insights && insights.insights) {
        // Format insights with proper HTML
        const formattedInsights = insights.insights
            .split('\n')
            .map(line => {
                if (line.startsWith('## ')) {
                    return `<h4>${line.substring(3)}</h4>`;
                } else if (line.startsWith('### ')) {
                    return `<h5>${line.substring(4)}</h5>`;
                } else if (line.trim() === '') {
                    return '';
                } else {
                    return `<p>${line}</p>`;
                }
            })
            .join('');
        
        insightsContainer.innerHTML = formattedInsights;
    } else {
        insightsContainer.innerHTML = '<p>No AI insights available for this dataset.</p>';
    }
}

// Update key statistics
function updateKeyStatistics(summary) {
    const statsGrid = document.getElementById('keyStats');
    
    if (summary) {
        statsGrid.innerHTML = `
            <div class="stat-item">
                <span class="stat-label">Numeric Columns</span>
                <span class="stat-value">${summary.numeric_columns || '--'}</span>
            </div>
            <div class="stat-item">
                <span class="stat-label">Categorical Columns</span>
                <span class="stat-value">${summary.categorical_columns || '--'}</span>
            </div>
            <div class="stat-item">
                <span class="stat-label">Missing Values</span>
                <span class="stat-value">${summary.total_missing_percentage ? summary.total_missing_percentage.toFixed(1) + '%' : '--'}</span>
            </div>
            <div class="stat-item">
                <span class="stat-label">Memory Usage</span>
                <span class="stat-value">${summary.memory_usage_mb ? summary.memory_usage_mb.toFixed(2) + ' MB' : '--'}</span>
            </div>
        `;
    }
}

// Update recommendations
function updateRecommendations(recommendations) {
    const listContainer = document.getElementById('recommendationsList');
    
    if (recommendations && recommendations.length > 0) {
        listContainer.innerHTML = recommendations.map(rec => `
            <div class="recommendation-item">
                <div class="recommendation-icon">
                    <i class="fas fa-${rec.type === 'data_cleaning' ? 'broom' : 
                                      rec.type === 'analysis' ? 'search' : 
                                      'exclamation-triangle'}"></i>
                </div>
                <div class="recommendation-content">
                    <h4>${rec.title}</h4>
                    <p>${rec.description}</p>
                    <p><small><strong>Action:</strong> ${rec.action}</small></p>
                </div>
            </div>
        `).join('');
    } else {
        listContainer.innerHTML = `
            <div class="recommendation-item">
                <div class="recommendation-icon">
                    <i class="fas fa-check-circle"></i>
                </div>
                <div class="recommendation-content">
                    <h4>Good Data Quality</h4>
                    <p>No major issues detected in the dataset. The data appears to be in good condition for analysis.</p>
                </div>
            </div>
        `;
    }
}

// Load sample data for preview
async function loadSampleData(filename) {
    try {
        // In a real implementation, this would fetch a sample of the data
        // For demo purposes, we'll create a mock data table
        
        const columns = currentDataset.columns_list || ['Column1', 'Column2', 'Column3', 'Column4'];
        const sampleData = [];
        
        for (let i = 0; i < 10; i++) {
            const row = { id: i + 1 };
            columns.forEach(col => {
                row[col] = `Sample ${i + 1}`;
            });
            sampleData.push(row);
        }
        
        currentData = {
            columns: columns,
            data: sampleData,
            totalRows: currentDataset.rows
        };
        
        updateDataTable();
        
    } catch (error) {
        console.error('Error loading sample data:', error);
    }
}

// Update data table
function updateDataTable() {
    if (!currentData) return;
    
    const table = document.getElementById('dataTable');
    const thead = table.querySelector('thead');
    const tbody = table.querySelector('tbody');
    
    // Clear existing content
    thead.innerHTML = '';
    tbody.innerHTML = '';
    
    // Create header
    const headerRow = document.createElement('tr');
    headerRow.innerHTML = '<th>#</th>';
    
    currentData.columns.forEach(col => {
        headerRow.innerHTML += `<th>${col}</th>`;
    });
    
    thead.appendChild(headerRow);
    
    // Calculate pagination
    const startIndex = (currentPage - 1) * pageSize;
    const endIndex = Math.min(startIndex + pageSize, currentData.totalRows);
    
    // Create sample rows (in real implementation, this would fetch from server)
    for (let i = startIndex; i < Math.min(startIndex + 10, currentData.totalRows); i++) {
        const row = document.createElement('tr');
        row.innerHTML = `<td>${i + 1}</td>`;
        
        currentData.columns.forEach(col => {
            row.innerHTML += `<td>Sample ${i + 1}</td>`;
        });
        
        tbody.appendChild(row);
    }
    
    // Update pagination info
    document.getElementById('pageInfo').textContent = 
        `Page ${currentPage} of ${Math.ceil(currentData.totalRows / pageSize)}`;
    
    // Update button states
    document.getElementById('prevPage').disabled = currentPage === 1;
    document.getElementById('nextPage').disabled = 
        currentPage === Math.ceil(currentData.totalRows / pageSize);
}

// Change page
function changePage(delta) {
    const totalPages = Math.ceil(currentData.totalRows / pageSize);
    const newPage = currentPage + delta;
    
    if (newPage >= 1 && newPage <= totalPages) {
        currentPage = newPage;
        updateDataTable();
    }
}

// Filter data table
function filterDataTable() {
    const searchTerm = document.getElementById('dataSearch').value.toLowerCase();
    
    if (!searchTerm || !currentData) {
        updateDataTable();
        return;
    }
    
    // In a real implementation, this would filter server-side
    // For demo, we'll just show a message
    const tbody = document.getElementById('dataTable').querySelector('tbody');
    tbody.innerHTML = `
        <tr>
            <td colspan="${currentData.columns.length + 1}" style="text-align: center; padding: 20px;">
                Search functionality would filter data here in a full implementation.<br>
                Search term: "${searchTerm}"
            </td>
        </tr>
    `;
}

// Switch between tabs
function switchTab(tabName) {
    // Hide all tab contents
    document.querySelectorAll('.tab-content').forEach(tab => {
        tab.classList.remove('active');
    });
    
    // Remove active class from all tab buttons
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    
    // Show selected tab content
    document.getElementById(`tab${tabName.charAt(0).toUpperCase() + tabName.slice(1)}`).classList.add('active');
    
    // Activate selected tab button (find by onclick attribute)
    const btn = document.querySelector(`[onclick="switchTab('${tabName}')"]`);
    if (btn) btn.classList.add('active');
}

// Load analysis history
async function loadAnalysisHistory() {
    try {
        const response = await fetch(`${API_BASE_URL}/history`);
        const result = await response.json();
        
        const historyList = document.getElementById('historyList');
        
        if (result.success && result.history && result.history.length > 0) {
            historyList.innerHTML = result.history.map(item => `
                <div class="history-item" onclick="loadHistoryItem(${item.id})">
                    <div class="history-name">${item.original_name}</div>
                    <small>${new Date(item.upload_time).toLocaleDateString()}</small>
                </div>
            `).join('');
        } else {
            historyList.innerHTML = `
                <div class="history-item">
                    <div class="history-name">No recent analysis</div>
                </div>
            `;
        }
        
    } catch (error) {
        console.error('Error loading history:', error);
    }
}

// Load history item
function loadHistoryItem(datasetId) {
    // This would load a previous analysis
    showNotification('Loading previous analysis...', 'info');
}

// Export results
function exportResults() {
    if (!currentAnalysis) {
        showError('No analysis results to export');
        return;
    }
    
    // Create export data
    const exportData = {
        dataset: currentDataset,
        analysis: currentAnalysis,
        timestamp: new Date().toISOString()
    };
    
    // Create and download JSON file
    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kaggle-analysis-${currentDataset.original_name}-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    
    showNotification('Results exported successfully!', 'success');
}

// Export for Tableau: create CSV files from analysis and download
function exportForTableau() {
    if (!currentAnalysis || !currentDataset) {
        showError('No analysis results to export');
        return;
    }

    // Export dataset summary and column-level stats as CSV
    const analysis = currentAnalysis.analysis || currentAnalysis;
    const cols = Object.keys(analysis.column_analysis || {});

    // Column-level CSV
    let colCsv = 'column,missing_values,missing_percentage,unique_values,type,mean,median,std,min,max\n';
    cols.forEach(col => {
        const a = (analysis.column_analysis || {})[col] || {};
        colCsv += `${col},${a.missing_values||0},${a.missing_percentage||0},${a.unique_values||0},${a.type||''},${a.mean||''},${a.median||''},${a.std||''},${a.min||''},${a.max||''}\n`;
    });

    // Overall DQS CSV
    const dqs = currentAnalysis.ai_insights?.data_summary ? null : null; // keep placeholder
    const dqsData = window.latestDQS || null;

    // Download column CSV
    const blob = new Blob([colCsv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `analysis_columns_${currentDataset.original_name || currentDataset.filename}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    showNotification('CSV files generated for Tableau import. Import the column CSV into Tableau.', 'success');
}

// Initialize placeholder charts
function initializePlaceholderCharts() {
    const chartConfigs = [
        { id: 'distributionChart', type: 'bar', label: 'Sample Distribution' },
        { id: 'correlationChart', type: 'bar', label: 'Correlation' },
        { id: 'missingDataChart', type: 'doughnut', label: 'Missing Data' },
        { id: 'outlierChart', type: 'boxplot', label: 'Outliers' }
    ];
    
    chartConfigs.forEach(config => {
        const ctx = document.getElementById(config.id).getContext('2d');
        
        // Create empty chart
        charts[config.id] = new Chart(ctx, {
            type: config.type,
            data: {
                labels: ['No data'],
                datasets: [{
                    label: config.label,
                    data: [0],
                    backgroundColor: 'rgba(200, 200, 200, 0.2)',
                    borderColor: 'rgba(200, 200, 200, 1)'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    tooltip: { enabled: false }
                }
            }
        });
    });
}

// Show loading overlay
function showLoading(message) {
    document.getElementById('loadingText').textContent = message;
    document.getElementById('loadingOverlay').style.display = 'flex';
}

// Hide loading overlay
function hideLoading() {
    document.getElementById('loadingOverlay').style.display = 'none';
}

// Show notification
function showNotification(message, type = 'info') {
    // Create notification element
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.innerHTML = `
        <i class="fas fa-${type === 'success' ? 'check-circle' : 
                          type === 'error' ? 'exclamation-circle' : 
                          'info-circle'}"></i>
        <span>${message}</span>
    `;
    
    // Add styles
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: ${type === 'success' ? '#34a853' : 
                     type === 'error' ? '#ea4335' : 
                     '#4285f4'};
        color: white;
        padding: 15px 20px;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        display: flex;
        align-items: center;
        gap: 10px;
        z-index: 1000;
        animation: slideIn 0.3s ease;
    `;
    
    // Add keyframe animation
    const style = document.createElement('style');
    style.textContent = `
        @keyframes slideIn {
            from { transform: translateX(100%); opacity: 0; }
            to { transform: translateX(0); opacity: 1; }
        }
    `;
    document.head.appendChild(style);
    
    // Add to page
    document.body.appendChild(notification);
    
    // Remove after 3 seconds
    setTimeout(() => {
        notification.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}

// Show error message
function showError(message) {
    showNotification(message, 'error');
}

// Add CSS for notifications
const notificationStyles = document.createElement('style');
notificationStyles.textContent = `
    @keyframes slideOut {
        from { transform: translateX(0); opacity: 1; }
        to { transform: translateX(100%); opacity: 0; }
    }
`;
document.head.appendChild(notificationStyles);