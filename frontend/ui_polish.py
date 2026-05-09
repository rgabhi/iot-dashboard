import re
import os

base_dir = '/Users/abhinavgupta/Downloads/IITD/ELL8224/project2/iot_dashboard/frontend'
css_file = os.path.join(base_dir, 'css/style.css')
js_file = os.path.join(base_dir, 'js/main.js')

# 1. Update CSS
with open(css_file, 'r') as f:
    css = f.read()

def repl_rem(m):
    num_str = "." + m.group(1)
    val = float(num_str)
    new_val = val + 0.15
    return f"font-size: {new_val:.2f}rem"

css = re.sub(r'font-size:\s*\.([0-9]+)rem', repl_rem, css)

css = css.replace('#92400E', '#FBBF24')
css = css.replace('background: #E5E8EF', 'background: #374151')
css = css.replace('background: #E1E4FE', 'background: var(--primary-soft)')
css = css.replace('background: #FBD7D7', 'background: rgba(239, 68, 68, 0.2)')
css = css.replace('#D1D5DB', '#4B5563')

with open(css_file, 'w') as f:
    f.write(css)

print("CSS updated.")

# 2. Update JS
with open(js_file, 'r') as f:
    js = f.read()

js = js.replace("#1E293B", "#F8FAFC")
js = js.replace("#334155", "#E2E8F0")
js = js.replace("#64748B", "#9CA3AF")
js = js.replace("#CCD3E0", "#374151")
js = js.replace("#E1E6EF", "#1F2937")

def repl_font_size(m):
    val = int(m.group(1))
    new_val = val + 2
    return f"fontSize: {new_val}"

js = re.sub(r'fontSize:\s*([0-9]+)', repl_font_size, js)

with open(js_file, 'w') as f:
    f.write(js)

print("JS updated.")
