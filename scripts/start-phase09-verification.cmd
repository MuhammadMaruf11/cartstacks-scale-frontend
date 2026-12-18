@echo off
setlocal
rem Override the repository .env API origin only for this isolated verification frontend process.
rem Keep the browser, API, CORS and host-only auth cookies on the same localhost site.
set "NEXT_PUBLIC_BASE_URL=http://localhost:4000"
set "NEXT_PRIVATE_BASE_URL=http://localhost:4000"
call npm run dev -- --hostname localhost --port 3000
endlocal
