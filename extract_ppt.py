
from pathlib import Path
from pptx import Presentation
import json

ROOT = Path(__file__).resolve().parent
UPLOADS = ROOT / "public" / "uploads"
OUTPUT = ROOT / "public" / "ppt_index.json"

def extract_text(shapes):
    texts = []
    for shape in shapes:
        if shape.has_text_frame:
            texts.append(shape.text)
        if shape.has_table:
            for row in shape.table.rows:
                for cell in row.cells:
                    texts.append(cell.text)
        if shape.shape_type == 6:
            texts.extend(extract_text(shape.shapes))
    return texts

results = []
for file in sorted(UPLOADS.glob("*.pptx")):
    if file.name.startswith("~$"):
        continue
    print(f"正在處理：{file.name}")
    presentation = Presentation(file)
    slides = []
    for i, slide in enumerate(presentation.slides, start=1):
        text = "\n".join(extract_text(slide.shapes))
        slides.append({
            "page": i,
            "text": text
        })
    results.append({
        "filename": file.name,
        "url": f"uploads/{file.name}",
        "slide_count": len(slides),
        "slides": slides,
        "content": "\n".join(s["text"] for s in slides)
    })
    print(f"成功擷取 {len(slides)} 頁")

with OUTPUT.open("w", encoding="utf-8") as f:
    json.dump(results, f, ensure_ascii=False, indent=2)

print(f"\n完成！共處理 {len(results)} 份簡報")
print(f"輸出位置：{OUTPUT}")
