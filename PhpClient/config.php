<?php
declare(strict_types=1);

// Override with:  API_URL=http://host:port/path/api php -S localhost:8000
return [
    'api_base_url' => getenv('API_URL')
        ?: 'http://localhost:8080/mini_llm_project-1.0-SNAPSHOT/api',
];
