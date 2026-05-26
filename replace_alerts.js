const fs = require('fs');
const path = require('path');

function walk(dir, callback) {
  fs.readdirSync(dir).forEach(f => {
    let dirPath = path.join(dir, f);
    let isDirectory = fs.statSync(dirPath).isDirectory();
    isDirectory ? walk(dirPath, callback) : callback(path.join(dir, f));
  });
}

walk('./app', (filePath) => {
  if (filePath.endsWith('.tsx') || filePath.endsWith('.ts')) {
    let content = fs.readFileSync(filePath, 'utf8');
    if (content.includes('alert(')) {
      // Add import { toast } from 'sonner'; if not present
      if (!content.includes("import { toast } from 'sonner';")) {
        content = "import { toast } from 'sonner';\n" + content;
      }
      
      // Replace alert('...') with toast.error('...') or toast.success('...')
      content = content.replace(/alert\((['"`])(.*?)(['"`])\)/g, (match, p1, p2, p3) => {
        if (p2.toLowerCase().includes('success')) {
          return `toast.success(${p1}${p2}${p3})`;
        } else if (p2.toLowerCase().includes('sent')) {
          return `toast.success(${p1}${p2}${p3})`;
        } else {
          return `toast.error(${p1}${p2}${p3})`;
        }
      });
      
      fs.writeFileSync(filePath, content, 'utf8');
      console.log(`Updated ${filePath}`);
    }
  }
});
