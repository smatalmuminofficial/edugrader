{
"$schema": "https://openapi.vercel.sh/vercel.json",
"version": 2,
"name": "edugrade-smart-grade-adjuster",
"cleanUrls": true,
"trailingSlash": false,
"rewrites": [
{
"source": "/",
"destination": "/edugrade_smart_grade_adjuster.html"
}
],
"headers": [
{
"source": "/(.*)",
"headers": [
{
"key": "X-Content-Type-Options",
"value": "nosniff"
},
{
"key": "X-Frame-Options",
"value": "SAMEORIGIN"
},
{
"key": "Referrer-Policy",
"value": "strict-origin-when-cross-origin"
},
{
"key": "Cache-Control",
"value": "no-cache, no-store, must-revalidate"
}
]
}
]
}
