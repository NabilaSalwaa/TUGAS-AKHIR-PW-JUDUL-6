// State aplikasi
let currentUnit = 'metric'; // 'metric' untuk Celsius, 'imperial' untuk Fahrenheit
let isDarkTheme = false;
let currentCity = null;
let favorites = JSON.parse(localStorage.getItem('weatherFavorites')) || ['Jakarta'];
let updateInterval;
const OPENWEATHER_API_KEY = '73744645f5c0e285d63e0e14c64985b1'; // Ganti dengan API key asli
const GEODB_API_KEY = 'f5a510844bmshb707a266a2448d6p1059b8jsn3fdf486ec29e'; // Ganti dengan API key asli

// Elemen DOM
const searchInput = document.getElementById('searchInput');
const searchBtn = document.getElementById('searchBtn');
const autocompleteList = document.getElementById('autocompleteList');
const unitToggle = document.getElementById('unitToggle');
const themeToggle = document.getElementById('themeToggle');
const refreshBtn = document.getElementById('refreshBtn');
const favoritesList = document.getElementById('favoritesList');
const loadingIndicator = document.getElementById('loadingIndicator');
const currentWeather = document.getElementById('currentWeather');
const errorMessage = document.getElementById('errorMessage');
const favoriteBtn = document.getElementById('favoriteBtn');
const lastUpdated = document.getElementById('lastUpdated');
const historyList = document.getElementById('historyList');
const shareBtn = document.getElementById('shareBtn');
const extremeNotif = document.getElementById('extremeNotif');

let searchHistory = JSON.parse(localStorage.getItem('weatherSearchHistory')) || [];
// Event Listeners
document.addEventListener('DOMContentLoaded', initApp);
searchBtn.addEventListener('click', handleSearch);
searchInput.addEventListener('input', handleAutocomplete);
searchInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') handleSearch();
});
unitToggle.addEventListener('change', toggleUnit);
themeToggle.addEventListener('change', toggleTheme);
refreshBtn.addEventListener('click', refreshWeather);
favoriteBtn.addEventListener('click', toggleFavorite);
if (shareBtn) shareBtn.addEventListener('click', shareWeather);

// Inisialisasi aplikasi
function initApp() {
    // Tampilkan tema yang disimpan
    const savedTheme = localStorage.getItem('weatherTheme');
    if (savedTheme === 'dark') {
        themeToggle.checked = true;
        toggleTheme();
    }

    // Tampilkan unit yang disimpan
    const savedUnit = localStorage.getItem('weatherUnit');
    if (savedUnit === 'imperial') {
        unitToggle.checked = true;
        currentUnit = 'imperial';
    }

    // Tampilkan kota favorit
    renderFavorites();

    // Tampilkan riwayat pencarian
    renderHistory();

    // Tampilkan kota default (Jakarta)
    getWeatherByCity('Jakarta');

    // Set interval untuk update otomatis setiap 5 menit
    updateInterval = setInterval(() => {
        if (currentCity) {
            getWeatherByCity(currentCity);
        }
    }, 5 * 60 * 1000);
}

// Fungsi untuk mencari kota dari GeoDB Cities API (auto-complete)
async function fetchCitySuggestions(query) {
    const url = `https://wft-geo-db.p.rapidapi.com/v1/geo/cities?namePrefix=${encodeURIComponent(query)}&limit=5&sort=-population`;
    try {
        const response = await fetch(url, {
            headers: {
                'X-RapidAPI-Key': GEODB_API_KEY,
                'X-RapidAPI-Host': 'wft-geo-db.p.rapidapi.com'
            }
        });
        const data = await response.json();
        return data.data.map(city => `${city.city}, ${city.country}`);
    } catch (error) {
        return [];
    }
}

// Fungsi untuk mencari cuaca berdasarkan kota
function handleSearch() {
    const city = searchInput.value.trim();
    if (city) {
        getWeatherByCity(city);
        addToHistory(city);
        searchInput.value = '';
        autocompleteList.classList.add('hidden');
    }
}
// Fitur riwayat pencarian
function addToHistory(city) {
    if (!searchHistory.includes(city)) {
        searchHistory.unshift(city);
        if (searchHistory.length > 8) searchHistory.pop();
        localStorage.setItem('weatherSearchHistory', JSON.stringify(searchHistory));
        renderHistory();
    }
}

function renderHistory() {
    if (!historyList) return;
    historyList.innerHTML = '';
    searchHistory.forEach(city => {
        const item = document.createElement('div');
        item.className = 'favorite-item';
        item.textContent = city;
        item.style.background = '#e0eafc';
        item.style.color = '#2d8cf0';
        item.addEventListener('click', () => {
            getWeatherByCity(city);
        });
        historyList.appendChild(item);
    });
}

// Fungsi untuk autocomplete
async function handleAutocomplete() {
    const query = searchInput.value.trim();
    if (query.length < 2) {
        autocompleteList.classList.add('hidden');
        return;
    }
    const matches = await fetchCitySuggestions(query);
    if (matches.length > 0) {
        autocompleteList.innerHTML = '';
        matches.forEach(city => {
            const item = document.createElement('div');
            item.className = 'autocomplete-item';
            item.textContent = city;
            item.addEventListener('click', () => {
                searchInput.value = city;
                autocompleteList.classList.add('hidden');
                getWeatherByCity(city);
            });
            autocompleteList.appendChild(item);
        });
        autocompleteList.classList.remove('hidden');
    } else {
        autocompleteList.classList.add('hidden');
    }
}

// Fungsi untuk toggle antara Celsius dan Fahrenheit
function toggleUnit() {
    currentUnit = unitToggle.checked ? 'imperial' : 'metric';
    localStorage.setItem('weatherUnit', currentUnit);
    
    if (currentCity) {
        getWeatherByCity(currentCity);
    }
}

// Fungsi untuk toggle tema gelap/terang
function toggleTheme() {
    isDarkTheme = themeToggle.checked;
    document.body.classList.toggle('dark-theme', isDarkTheme);
    localStorage.setItem('weatherTheme', isDarkTheme ? 'dark' : 'light');
}

// Fungsi untuk refresh data cuaca
function refreshWeather() {
    if (currentCity) {
        getWeatherByCity(currentCity);
    }
}

// Fungsi untuk toggle kota favorit
function toggleFavorite() {
    if (!currentCity) return;

    const index = favorites.indexOf(currentCity);
    if (index === -1) {
        favorites.push(currentCity);
        favoriteBtn.innerHTML = '<i class="fas fa-star"></i>';
    } else {
        favorites.splice(index, 1);
        favoriteBtn.innerHTML = '<i class="far fa-star"></i>';
    }

    localStorage.setItem('weatherFavorites', JSON.stringify(favorites));
    renderFavorites();
}

// Fungsi untuk menampilkan daftar kota favorit
function renderFavorites() {
    favoritesList.innerHTML = '';
    favorites.forEach(city => {
        const item = document.createElement('div');
        item.className = 'favorite-item';
        item.textContent = city;
        item.addEventListener('click', () => {
            getWeatherByCity(city);
        });
        favoritesList.appendChild(item);
    });
}

// Fungsi untuk mendapatkan data cuaca berdasarkan nama kota dari OpenWeatherMap API
async function getWeatherByCity(city) {
    showLoading();
    hideError();
    try {
        // Ambil data current weather
        const currentUrl = `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(city)}&units=${currentUnit}&appid=${OPENWEATHER_API_KEY}`;
        const currentRes = await fetch(currentUrl);
        if (!currentRes.ok) throw new Error('City not found');
        const currentData = await currentRes.json();

        // Ambil data 5-day forecast
        const forecastUrl = `https://api.openweathermap.org/data/2.5/forecast?q=${encodeURIComponent(city)}&units=${currentUnit}&appid=${OPENWEATHER_API_KEY}`;
        const forecastRes = await fetch(forecastUrl);
        if (!forecastRes.ok) throw new Error('Forecast not found');
        const forecastData = await forecastRes.json();

        // Proses data current weather
        const current = {
            temp: Math.round(currentData.main.temp),
            humidity: currentData.main.humidity,
            windSpeed: currentData.wind.speed,
            pressure: currentData.main.pressure,
            visibility: Math.round((currentData.visibility || 0) / 1000),
            description: currentData.weather[0].description,
            icon: getWeatherIcon(currentData.weather[0].icon)
        };

        // Proses data forecast (ambil 1 data per hari, jam 12:00)
        const forecast = [];
        const dailyMap = {};
        forecastData.list.forEach(item => {
            const date = new Date(item.dt_txt);
            const day = date.toISOString().split('T')[0];
            if (date.getHours() === 12 && !dailyMap[day]) {
                dailyMap[day] = true;
                forecast.push({
                    date: day,
                    temp_max: Math.round(item.main.temp_max),
                    temp_min: Math.round(item.main.temp_min),
                    description: item.weather[0].description,
                    icon: getWeatherIcon(item.weather[0].icon)
                });
            }
        });

        // Update UI dengan data yang diterima
        updateCurrentWeather(city, current);
        updateForecast(forecast.slice(0, 5));
        currentCity = city;
        updateFavoriteStatus();
        hideLoading();
        currentWeather.classList.remove('hidden');
        updateLastUpdated();
        checkExtremeWeather(current);
    } catch (error) {
        showError('City not found or API error. Please try another location.');
        hideLoading();
    }
}

// Fungsi untuk memperbarui tampilan cuaca saat ini
function updateCurrentWeather(city, data) {
    document.getElementById('locationName').textContent = city;
    document.getElementById('timestamp').textContent = new Date().toLocaleString();
    document.getElementById('temperatureValue').textContent = data.temp;
    document.getElementById('temperatureUnit').textContent = currentUnit === 'imperial' ? '°F' : '°C';
    document.getElementById('weatherDescription').textContent = data.description;
    document.getElementById('weatherIcon').className = `weather-icon ${data.icon}`;
    document.getElementById('humidityValue').textContent = `${data.humidity}%`;
    document.getElementById('windSpeedValue').textContent = `${data.windSpeed} ${currentUnit === 'imperial' ? 'mph' : 'm/s'}`;
    document.getElementById('pressureValue').textContent = `${data.pressure} hPa`;
    document.getElementById('visibilityValue').textContent = `${data.visibility} km`;
    if (extremeNotif) extremeNotif.classList.add('hidden');
}
// Fitur notifikasi cuaca ekstrem
function checkExtremeWeather(data) {
    let notif = '';
    if (data.temp >= 35) notif += '⚠️ Panas ekstrem!';
    if (data.temp <= 5) notif += '⚠️ Dingin ekstrem!';
    if (data.windSpeed >= 15) notif += '⚠️ Angin kencang!';
    if (data.description.toLowerCase().includes('rain') || data.description.toLowerCase().includes('hujan')) notif += '⚠️ Hujan lebat!';
    if (notif && extremeNotif) {
        extremeNotif.textContent = notif;
        extremeNotif.classList.remove('hidden');
    } else if (extremeNotif) {
        extremeNotif.classList.add('hidden');
    }
}
// Fitur share hasil cuaca
// Fitur share hasil cuaca dengan pilihan
function shareWeather() {
    const shareOptions = document.getElementById('shareOptions');
    if (!shareOptions) return;
    shareOptions.classList.toggle('hidden');
    // Tutup jika klik di luar
    document.addEventListener('click', function handler(e) {
        if (!shareOptions.contains(e.target) && e.target !== shareBtn) {
            shareOptions.classList.add('hidden');
            document.removeEventListener('click', handler);
        }
    });
}

// Event untuk pilihan share
document.addEventListener('DOMContentLoaded', function() {
    const shareOptions = document.getElementById('shareOptions');
    if (shareOptions) {
        shareOptions.addEventListener('click', function(e) {
            if (e.target.classList.contains('share-choice')) {
                const city = currentCity || '-';
                const temp = document.getElementById('temperatureValue').textContent;
                const unit = document.getElementById('temperatureUnit').textContent;
                const desc = document.getElementById('weatherDescription').textContent;
                const url = window.location.href;
                const text = `Cuaca di ${city}: ${temp}${unit}, ${desc}. Cek detail di ${url}`;
                if (e.target.dataset.type === 'wa') {
                    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`);
                } else if (e.target.dataset.type === 'email') {
                    window.open(`mailto:?subject=Info Cuaca ${city}&body=${encodeURIComponent(text)}`);
                } else if (e.target.dataset.type === 'tg') {
                    window.open(`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`);
                } else if (e.target.dataset.type === 'copy') {
                    if (navigator.clipboard) {
                        navigator.clipboard.writeText(text);
                        alert('Info cuaca berhasil disalin ke clipboard!');
                    } else {
                        prompt('Copy info cuaca:', text);
                    }
                }
                shareOptions.classList.add('hidden');
            }
        });
    }
});

// Fungsi untuk memperbarui tampilan forecast
function updateForecast(forecastData) {
    const forecastCards = document.getElementById('forecastCards');
    forecastCards.innerHTML = '';
    forecastData.forEach(day => {
        const date = new Date(day.date);
        const formattedDate = date.toLocaleDateString('en-US', {
            weekday: 'short',
            month: 'short',
            day: 'numeric'
        });
        const card = document.createElement('div');
        card.className = 'forecast-card';
        card.innerHTML = `
            <div class="forecast-date">${formattedDate}</div>
            <i class="forecast-icon ${day.icon}"></i>
            <div class="forecast-description">${day.description}</div>
            <div class="forecast-temp">
                <span class="temp-max">${day.temp_max}°</span>
                <span class="temp-min">${day.temp_min}°</span>
            </div>
        `;
        forecastCards.appendChild(card);
    });
}
// Fungsi untuk mapping icon OpenWeatherMap ke FontAwesome
function getWeatherIcon(owmIcon) {
    // Mapping sederhana, bisa diperluas
    const map = {
        '01d': 'fas fa-sun',
        '01n': 'fas fa-moon',
        '02d': 'fas fa-cloud-sun',
        '02n': 'fas fa-cloud-moon',
        '03d': 'fas fa-cloud',
        '03n': 'fas fa-cloud',
        '04d': 'fas fa-cloud',
        '04n': 'fas fa-cloud',
        '09d': 'fas fa-cloud-showers-heavy',
        '09n': 'fas fa-cloud-showers-heavy',
        '10d': 'fas fa-cloud-rain',
        '10n': 'fas fa-cloud-rain',
        '11d': 'fas fa-bolt',
        '11n': 'fas fa-bolt',
        '13d': 'fas fa-snowflake',
        '13n': 'fas fa-snowflake',
        '50d': 'fas fa-smog',
        '50n': 'fas fa-smog'
    };
    return map[owmIcon] || 'fas fa-question';
}

// Fungsi untuk memperbarui status favorit
function updateFavoriteStatus() {
    const isFavorite = favorites.includes(currentCity);
    favoriteBtn.innerHTML = isFavorite ? '<i class="fas fa-star star-animate"></i>' : '<i class="far fa-star"></i>';
    // Animasi star
    if (isFavorite) {
        favoriteBtn.querySelector('i').style.transition = 'transform 0.4s';
        favoriteBtn.querySelector('i').style.transform = 'scale(1.3)';
        setTimeout(() => {
            favoriteBtn.querySelector('i').style.transform = 'scale(1)';
        }, 400);
    }
}

// Fungsi untuk memperbarui waktu terakhir diperbarui
function updateLastUpdated() {
    lastUpdated.textContent = `Last updated: ${new Date().toLocaleString()}`;
}

// Fungsi untuk menampilkan loading indicator
function showLoading() {
    loadingIndicator.classList.remove('hidden');
    currentWeather.classList.add('hidden');
}

// Fungsi untuk menyembunyikan loading indicator
function hideLoading() {
    loadingIndicator.classList.add('hidden');
}

// Fungsi untuk menampilkan pesan error
function showError(message) {
    errorMessage.textContent = message;
    errorMessage.classList.remove('hidden');
}

// Fungsi untuk menyembunyikan pesan error
function hideError() {
    if (errorMessage) errorMessage.classList.add('hidden');
}