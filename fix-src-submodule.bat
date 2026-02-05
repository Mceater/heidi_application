@echo off
cd /d "F:\Projects\heidi_app\my-as-frontend"

echo Removing src from Git index (clears submodule link)...
git rm --cached src 2>nul
if exist "src\.git" (
  echo Deleting src\.git so src is a normal folder...
  rmdir /s /q "src\.git"
)

echo Adding src as a normal folder...
git add src

echo Committing...
git commit -m "Fix: treat src as normal folder, not submodule"

echo Pushing to GitHub...
git push origin main --force

echo Done. Refresh GitHub; src should show as a normal folder.
pause
