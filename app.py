import os
import requests
import xml.etree.ElementTree as ET
from bs4 import BeautifulSoup
from flask import Flask, jsonify, render_template, request
from datetime import datetime

app = Flask(__name__)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

# In-memory cache for parsed release notes
cache = {
    "data": None,
    "last_fetched": None
}

def parse_release_notes(xml_content):
    ns = {'atom': 'http://www.w3.org/2005/Atom'}
    try:
        root = ET.fromstring(xml_content)
    except Exception as e:
        print(f"Error parsing XML: {e}")
        return []

    entries_data = []
    for entry in root.findall('atom:entry', ns):
        title_elem = entry.find('atom:title', ns)
        date_str = title_elem.text.strip() if title_elem is not None else "Unknown Date"
        
        updated_elem = entry.find('atom:updated', ns)
        updated_iso = updated_elem.text.strip() if updated_elem is not None else ""
        
        id_elem = entry.find('atom:id', ns)
        entry_id = id_elem.text.strip() if id_elem is not None else ""
        
        link_elem = entry.find('atom:link[@rel="alternate"]', ns)
        link = link_elem.attrib.get('href', '') if link_elem is not None else ""
        
        content_elem = entry.find('atom:content', ns)
        content_html = content_elem.text if content_elem is not None else ""
        
        # Parse content_html using BeautifulSoup to break it into individual updates
        soup = BeautifulSoup(content_html, 'html.parser')
        updates = []
        current_type = "Update"
        current_content_parts = []
        
        # We walk through elements to group content under each H3 type heading
        for child in soup.contents:
            if child.name == 'h3':
                if current_content_parts:
                    update_html = "".join(str(c) for c in current_content_parts)
                    text_content = BeautifulSoup(update_html, 'html.parser').get_text()
                    updates.append({
                        'type': current_type,
                        'content_html': update_html.strip(),
                        'text_content': text_content.strip()
                    })
                    current_content_parts = []
                current_type = child.get_text().strip()
            else:
                current_content_parts.append(child)
                
        if current_content_parts:
            update_html = "".join(str(c) for c in current_content_parts)
            text_content = BeautifulSoup(update_html, 'html.parser').get_text()
            updates.append({
                'type': current_type,
                'content_html': update_html.strip(),
                'text_content': text_content.strip()
            })
            
        entries_data.append({
            'id': entry_id,
            'date_str': date_str,
            'updated_iso': updated_iso,
            'link': link,
            'updates': updates
        })
        
    return entries_data

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/release-notes')
def get_release_notes():
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    
    if cache['data'] is not None and not force_refresh:
        return jsonify({
            'success': True,
            'source': 'cache',
            'last_fetched': cache['last_fetched'],
            'data': cache['data']
        })
        
    try:
        headers = {
            'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
        }
        response = requests.get(FEED_URL, headers=headers, timeout=15)
        response.raise_for_status()
        
        parsed_data = parse_release_notes(response.content)
        cache['data'] = parsed_data
        cache['last_fetched'] = datetime.utcnow().isoformat() + 'Z'
        
        return jsonify({
            'success': True,
            'source': 'network',
            'last_fetched': cache['last_fetched'],
            'data': parsed_data
        })
    except Exception as e:
        if cache['data'] is not None:
            return jsonify({
                'success': True,
                'source': 'cache_fallback',
                'last_fetched': cache['last_fetched'],
                'warning': str(e),
                'data': cache['data']
            })
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

if __name__ == '__main__':
    # Flask port is 5001 to avoid common macOS 5000 AirPlay port conflicts
    app.run(host='0.0.0.0', port=5001, debug=True)
