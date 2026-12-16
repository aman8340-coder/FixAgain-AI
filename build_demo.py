from pathlib import Path
import json,shutil,base64
w=Path('web')
config=json.loads((w/'data.json').read_text('utf-8'))
examples=json.loads(Path('ml/examples.json').read_text('utf-8'))
config['labels']=list(examples)+['Unclassified']
script='const config='+json.dumps(config)+';\nconst training='+json.dumps(examples)+';\n'+(w/'demo.js').read_text('utf-8')
html=(w/'index.html').read_text('utf-8').replace('/*CONFIG*/',script)
css=(w/'style.css').read_text('utf-8')
for file in ('fonts/400Regular.woff','fonts/700Bold.woff','campus.svg'):
    mime='font/woff' if 'woff' in file else 'image/svg+xml'
    css=css.replace(file,'data:'+mime+';base64,'+base64.b64encode((w/file).read_bytes()).decode())
html=html.replace('<link rel="stylesheet" href="style.css">','<style>'+css+'</style>')
for f in ['app.js','icons.js','chat.js']:
    html=html.replace('<script src="'+f+'"></script>','<script>'+(w/f).read_text('utf-8')+'</script>')
html+='\n<!--\n'+(w/'fonts/OFL.txt').read_text('utf-8')+'\n'+(w/'LUCIDE-LICENSE.txt').read_text('utf-8')+'\n-->'
Path('Quick-Demo.html').write_text(html,encoding='utf-8')
target=Path('docs')
target.mkdir(exist_ok=True)
(target/'index.html').write_text(html,encoding='utf-8')
