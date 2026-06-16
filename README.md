# BigQuery Release Notes Tracker & Tweet Composer

A sleek web application built with Python Flask, HTML, CSS, and JavaScript that fetches the live BigQuery Release Notes RSS/Atom feed, parses and structures it, and allows you to select any update to Tweet about it.

## Features

- **Granular Updates**: Splitting daily aggregated release logs into individual update items (Feature, Issue, Fix, Change, Deprecation).
- **Interactive Timeline**: Responsive timeline styled with CSS variables and glowing ambient spheres.
- **Dynamic Filter & Search**: Real-time filtering by categories (using toggle pills) and free-text search query.
- **Tweet Composer Modal**:
  - Highlights the selected release note card.
  - Automatically loads a pre-composed tweet draft with hashtags, date, and link.
  - Real-time character counter showing warning (orange) or error (red).
  - **Auto-Shorten** button that intelligently trims down the update text to ensure the complete tweet sits under 280 characters without truncating URLs or hashtags.
- **Caching & Refresh Control**: Caches results in-memory to prevent rate-limiting or latency. Refresh button overrides cache with a loading spinner.
- **Dark/Light Theme Toggle**: Saves your UI theme preference in local storage.

## Getting Started

### 1. Setup Environment
A Python virtual environment is set up. To activate and install dependencies:
```bash
source venv/bin/activate
pip install -r requirements.txt
```

### 2. Run the Application
Start the Flask development server:
```bash
python app.py
```
The server runs on **port 5001** to avoid macOS AirPlay conflicts.

### 3. Open in Browser
Visit [http://127.0.0.1:5001/](http://127.0.0.1:5001/) to view the application.
