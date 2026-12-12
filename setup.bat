@echo off
powershell -Command "Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned -Force"
cd /d C:\ZenovaBizStudio
call npm create vite@latest . -- --template react
call npm install
call npm install @supabase/supabase-js lucide-react
call npm install -D tailwindcss@3 postcss autoprefixer
call npx tailwindcss init -p
pause