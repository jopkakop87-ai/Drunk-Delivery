from moviepy import VideoFileClip, CompositeVideoClip
from PIL import Image, ImageFilter
import numpy as np

INPUT_VIDEO = "Desktop 2026.12.13 - 13.51.30.03.mp4"
OUTPUT_VIDEO = "tiktok_clean.mp4"

# Обрезаем первые 5 секунд (убираем плашку NVIDIA и медленный старт)
clip = VideoFileClip(INPUT_VIDEO, audio=False).subclipped(5.0)

w, h = clip.size
cropped = clip.cropped(x1=12, y1=32, x2=w - 12, y2=h - 48)

def blur_frame(frame):
    small = Image.fromarray(frame).resize((270, 480), Image.Resampling.BILINEAR)
    blurred = small.filter(ImageFilter.GaussianBlur(10))
    return np.array(blurred.resize((1080, 1920), Image.Resampling.BILINEAR))

bg = cropped.image_transform(blur_frame)
fg = cropped.resized(width=1080).with_position(("center", "center"))

final = CompositeVideoClip([bg, fg], size=(1080, 1920))
final.write_videofile(OUTPUT_VIDEO, fps=30, codec="libx264")
print("Чистое видео без плашки NVIDIA готово ->", OUTPUT_VIDEO)
