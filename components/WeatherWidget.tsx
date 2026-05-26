'use client';

import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudRain, CloudSnow, Sun, Wind } from 'lucide-react';

interface WeatherWidgetProps {
  address: string;
}

export function WeatherWidget({ address }: WeatherWidgetProps) {
  const [weather, setWeather] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!address) {
      setLoading(false);
      setError('No address provided');
      return;
    }

    const fetchWeather = async () => {
      try {
        // 1. Geocode the address
        const geoRes = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(address)}&count=1&language=en&format=json`);
        const geoData = await geoRes.json();

        if (!geoData.results || geoData.results.length === 0) {
          throw new Error('Could not find location');
        }

        const { latitude, longitude, name, admin1 } = geoData.results[0];

        // 2. Fetch weather
        const weatherRes = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current_weather=true&daily=temperature_2m_max,temperature_2m_min,weathercode&timezone=auto`);
        const weatherData = await weatherRes.json();

        setWeather({
          locationName: `${name}${admin1 ? `, ${admin1}` : ''}`,
          current: weatherData.current_weather,
          daily: weatherData.daily
        });
      } catch (err: any) {
        // Only log actual network/API errors, not just "location not found"
        if (err.message !== 'Could not find location') {
          console.error('Error fetching weather:', err);
        }
        setError(err.message || 'Failed to load weather');
      } finally {
        setLoading(false);
      }
    };

    fetchWeather();
  }, [address]);

  if (loading) {
    return (
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">Site Weather</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-12 flex items-center justify-center text-sm text-muted-foreground">Loading weather...</div>
        </CardContent>
      </Card>
    );
  }

  if (error || !weather) {
    return (
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">Site Weather</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-sm text-muted-foreground">{error || 'Weather unavailable'}</div>
        </CardContent>
      </Card>
    );
  }

  const getWeatherIcon = (code: number) => {
    // WMO Weather interpretation codes (https://open-meteo.com/en/docs)
    if (code === 0) return <Sun className="h-8 w-8 text-yellow-500" />;
    if (code === 1 || code === 2 || code === 3) return <Cloud className="h-8 w-8 text-gray-400" />;
    if (code === 45 || code === 48) return <CloudFog className="h-8 w-8 text-gray-400" />;
    if (code >= 51 && code <= 67) return <CloudDrizzle className="h-8 w-8 text-blue-400" />;
    if (code >= 71 && code <= 77) return <CloudSnow className="h-8 w-8 text-blue-200" />;
    if (code >= 80 && code <= 82) return <CloudRain className="h-8 w-8 text-blue-500" />;
    if (code >= 95) return <CloudLightning className="h-8 w-8 text-purple-500" />;
    return <Sun className="h-8 w-8 text-yellow-500" />;
  };

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground flex items-center justify-between">
          <span>Site Weather</span>
          <span className="text-xs font-normal truncate max-w-[120px]" title={weather.locationName}>{weather.locationName}</span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            {getWeatherIcon(weather.current.weathercode)}
            <div>
              <div className="text-2xl font-bold">{Math.round(weather.current.temperature)}°C</div>
              <div className="text-xs text-muted-foreground flex items-center">
                <Wind className="h-3 w-3 mr-1" /> {weather.current.windspeed} km/h
              </div>
            </div>
          </div>
          <div className="text-right">
            <div className="text-sm font-medium">Today</div>
            <div className="text-xs text-muted-foreground">
              H: {Math.round(weather.daily.temperature_2m_max[0])}° L: {Math.round(weather.daily.temperature_2m_min[0])}°
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
