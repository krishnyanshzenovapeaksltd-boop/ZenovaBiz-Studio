@echo off
cd /d C:\ZenovaBizStudio

> tailwind.config.js (
echo export default {
echo   content: ["./index.html", "./src/**/*.{js,jsx}"],
echo   theme: { extend: {} },
echo   plugins: [],
echo }
)

> src\index.css (
echo @tailwind base;
echo @tailwind components;
echo @tailwind utilities;
)

echo Step 1 aur 2 complete! Ab sirf src\App.jsx mein code paste karna hai.
notepad src\App.jsx