// Open-Meteo API (Free, No API Key Required)
const GEO_API_URL = "https://geocoding-api.open-meteo.com/v1/search";
const WEATHER_API_URL = "https://api.open-meteo.com/v1/forecast";

// DOM Elements
const cityInput = document.getElementById('city-input');
const searchBtn = document.getElementById('search-btn');
const loadingDiv = document.getElementById('loading');
const errorDiv = document.getElementById('error-message');
const weatherInfo = document.getElementById('weather-info');
const suggestionsList = document.getElementById('suggestions');

// Weather Data Elements
const cityNameEl = document.getElementById('city-name');
const tempEl = document.getElementById('temperature');
const conditionEl = document.getElementById('weather-condition');
const humidityEl = document.getElementById('humidity');
const windSpeedEl = document.getElementById('wind-speed');
const weatherIcon = document.getElementById('weather-icon');

// Default City
const DEFAULT_CITY = "London";

// Event Listeners
searchBtn.addEventListener('click', () => handleSearch(cityInput.value.trim()));
cityInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') handleSearch(cityInput.value.trim());
});

// Autocomplete debounce timer
let debounceTimer;

cityInput.addEventListener('input', (e) => {
    clearTimeout(debounceTimer);
    const query = e.target.value.trim();
    
    if (query.length < 2) {
        suggestionsList.innerHTML = '';
        suggestionsList.classList.add('hidden');
        return;
    }

    debounceTimer = setTimeout(() => {
        fetchSuggestions(query);
    }, 500); // 500ms debounce
});

// Close suggestions when clicking outside
document.addEventListener('click', (e) => {
    if (!cityInput.contains(e.target) && !suggestionsList.contains(e.target)) {
        suggestionsList.classList.add('hidden');
    }
});

// Initial Load
document.addEventListener('DOMContentLoaded', () => {
    handleSearch(DEFAULT_CITY);
});

async function fetchSuggestions(query) {
    try {
        const response = await fetch(`${GEO_API_URL}?name=${encodeURIComponent(query)}&count=5&language=en&format=json`);
        const data = await response.json();

        suggestionsList.innerHTML = '';

        if (data.results && data.results.length > 0) {
            data.results.forEach(location => {
                const li = document.createElement('li');
                li.className = 'suggestion-item';
                
                // Format: City, State/Admin1, Country
                const parts = [location.name];
                if (location.admin1) parts.push(location.admin1);
                if (location.country) parts.push(location.country);
                
                li.innerHTML = `
                    <i class="fa-solid fa-location-dot"></i>
                    <span>${parts.join(', ')}</span>
                `;
                
                li.addEventListener('click', () => {
                    cityInput.value = location.name;
                    suggestionsList.classList.add('hidden');
                    fetchWeatherByCoords(location);
                });

                suggestionsList.appendChild(li);
            });
            suggestionsList.classList.remove('hidden');
        } else {
            suggestionsList.classList.add('hidden');
        }
    } catch (error) {
        console.error('Error fetching suggestions:', error);
    }
}

async function handleSearch(city) {
    if (!city) return;
    
    // Clear input and blur to hide software keyboard on mobile
    cityInput.value = '';
    cityInput.blur();
    suggestionsList.classList.add('hidden');
    
    // UI State management: show loading, hide others
    weatherInfo.classList.add('hidden');
    errorDiv.classList.add('hidden');
    loadingDiv.classList.remove('hidden');

    try {
        // 1. Get Coordinates for the city
        const geoResponse = await fetch(`${GEO_API_URL}?name=${encodeURIComponent(city)}&count=1&language=en&format=json`);
        const geoData = await geoResponse.json();

        if (!geoData.results || geoData.results.length === 0) {
            throw new Error('City not found');
        }

        const location = geoData.results[0];
        await fetchWeatherByCoords(location);

    } catch (error) {
        console.error('Error fetching weather:', error);
        showError("City not found. Please try again.");
        loadingDiv.classList.add('hidden');
    }
}

async function fetchWeatherByCoords(location) {
    const { latitude, longitude, name, country, admin1 } = location;
    
    // UI State management: show loading, hide others
    weatherInfo.classList.add('hidden');
    errorDiv.classList.add('hidden');
    loadingDiv.classList.remove('hidden');

    try {
        // 2. Get Weather using coordinates
        const weatherResponse = await fetch(`${WEATHER_API_URL}?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&timezone=auto`);
        
        if (!weatherResponse.ok) {
            throw new Error('Failed to fetch weather data');
        }

        const weatherData = await weatherResponse.json();
        
        // Format display name
        const displayRegion = admin1 ? `${admin1}, ${country}` : country;

        updateUI({
            name,
            country: displayRegion,
            current: weatherData.current
        });

    } catch (error) {
        console.error('Error fetching weather:', error);
        showError("Failed to get weather data.");
    } finally {
        loadingDiv.classList.add('hidden');
    }
}

function updateUI(data) {
    // Update Elements
    cityNameEl.textContent = `${data.name}, ${data.country || ''}`;
    tempEl.textContent = `${Math.round(data.current.temperature_2m)}°C`;
    humidityEl.textContent = `${data.current.relative_humidity_2m}%`;
    windSpeedEl.textContent = `${Math.round(data.current.wind_speed_10m)} km/h`;

    // Process Weather Code
    const weatherDetails = getWeatherDetails(data.current.weather_code);
    conditionEl.textContent = weatherDetails.description;
    
    // Set Weather Icon
    weatherIcon.src = `https://openweathermap.org/img/wn/${weatherDetails.icon}@4x.png`;
    weatherIcon.alt = weatherDetails.description;
    
    // Show info container
    weatherInfo.classList.remove('hidden');
}

function showError(message) {
    const errorP = errorDiv.querySelector('p');
    errorP.textContent = message;
    errorDiv.classList.remove('hidden');
}

// WMO Weather interpretation codes
function getWeatherDetails(code) {
    const weatherMap = {
        0: { description: 'Clear sky', icon: '01d' },
        1: { description: 'Mainly clear', icon: '02d' },
        2: { description: 'Partly cloudy', icon: '03d' },
        3: { description: 'Overcast', icon: '04d' },
        45: { description: 'Fog', icon: '50d' },
        48: { description: 'Depositing rime fog', icon: '50d' },
        51: { description: 'Light drizzle', icon: '09d' },
        53: { description: 'Moderate drizzle', icon: '09d' },
        55: { description: 'Dense drizzle', icon: '09d' },
        56: { description: 'Light freezing drizzle', icon: '09d' },
        57: { description: 'Dense freezing drizzle', icon: '09d' },
        61: { description: 'Slight rain', icon: '10d' },
        63: { description: 'Moderate rain', icon: '10d' },
        65: { description: 'Heavy rain', icon: '10d' },
        66: { description: 'Light freezing rain', icon: '13d' },
        67: { description: 'Heavy freezing rain', icon: '13d' },
        71: { description: 'Slight snow fall', icon: '13d' },
        73: { description: 'Moderate snow fall', icon: '13d' },
        75: { description: 'Heavy snow fall', icon: '13d' },
        77: { description: 'Snow grains', icon: '13d' },
        80: { description: 'Slight rain showers', icon: '09d' },
        81: { description: 'Moderate rain showers', icon: '09d' },
        82: { description: 'Violent rain showers', icon: '09d' },
        85: { description: 'Slight snow showers', icon: '13d' },
        86: { description: 'Heavy snow showers', icon: '13d' },
        95: { description: 'Thunderstorm', icon: '11d' },
        96: { description: 'Thunderstorm with slight hail', icon: '11d' },
        99: { description: 'Thunderstorm with heavy hail', icon: '11d' }
    };

    return weatherMap[code] || { description: 'Unknown', icon: '03d' };
}
