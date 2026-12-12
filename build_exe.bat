@echo off
pip install websockets
pyinstaller --noconfirm --onefile --windowed --name "DrunkDelivery" --icon=icon.ico --add-data "icon.ico;." --add-data "dist;dist" --collect-all websockets desktop.py
pause