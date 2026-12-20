'use strict';

const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '../..');
const {
  stripComments,
  belongsToReto
} = require('./comunes');

module.exports = {
  'semana-00': [
    {
      id: '01',
      name: '01-dockerfile-roto',
      validate: files =>
        files.some(f => {
          const code = stripComments(f.content);
          // "daemon off" debe estar en la instrucción que arranca nginx, no en cualquier texto
          // (un LABEL con esas palabras aprobaba un CMD ["nginx"] que sigue apagándose).
          return (
            /FROM\s+nginx/i.test(code) &&
            /^(CMD|ENTRYPOINT|RUN)\b.*daemon\s+off/im.test(code)
          );
        })
    },
    {
      id: '02',
      name: '02-variable-entorno-faltante',
      validate: (files, weekPath) => {
        if (files.some(f => /^ENV\s+APP_SECRET_TOKEN\b/im.test(stripComments(f.content)))) {
          return true;
        }
        // Solución 2 del reto: documentar `docker run -e APP_SECRET_TOKEN=...` en el README propio.
        // El README oficial del reto ya trae esas palabras, así que una copia sin cambios no cuenta.
        if (weekPath && fs.existsSync(weekPath)) {
          const reto02Dir = fs
            .readdirSync(weekPath, { withFileTypes: true })
            .find(d => d.isDirectory() && /^0?2([^0-9]|$)/.test(d.name));
          if (reto02Dir) {
            const readmePath = path.join(weekPath, reto02Dir.name, 'README.md');
            if (fs.existsSync(readmePath)) {
              const md = fs.readFileSync(readmePath, 'utf8');
              const officialPath = path.join(
                ROOT,
                'semana-00-fundamentos-docker/2.reto-roto/02-variable-entorno-faltante/README.md'
              );
              const normalize = s => s.replace(/\s+/g, ' ').trim();
              const isUnchangedCopy =
                fs.existsSync(officialPath) && normalize(md) === normalize(fs.readFileSync(officialPath, 'utf8'));
              return !isUnchangedCopy && /(-e|--env)\s+["']?APP_SECRET_TOKEN=\S+/i.test(md);
            }
          }
        }
        return false;
      }
    },
    {
      id: '03',
      name: '03-contenedor-como-root',
      validate: files =>
        files.some(f => {
          if (!belongsToReto(f, '03', /RETO\s*3/i, true) && !/root/i.test(f.relPath)) return false;
          const code = stripComments(f.content);
          if (!/^FROM\s+python/im.test(code)) return false;
          // Cuenta el ÚLTIMO USER: un "USER root" después de "USER appuser" deja el proceso como root.
          const users = [...code.matchAll(/^USER\s+(\S+)/gim)].map(m => m[1].split(':')[0]);
          if (users.length === 0) return false;
          const last = users[users.length - 1];
          if (/^(root|0)$/i.test(last)) return false;
          if (/^\d+$/.test(last)) return true; // UID numérico distinto de 0
          if (/^(nobody|guest)$/i.test(last)) return true; // usuarios sin privilegios que ya trae Alpine
          // Un usuario con nombre debe crearse en la imagen; si no, el contenedor no arranca
          // ("unable to find user").
          return new RegExp(`\\b(adduser|useradd)\\b[^\\n]*\\b${last}\\b`, 'i').test(code);
        })
    },
    {
      id: '04',
      name: '04-dockerignore-y-archivos-secretos',
      validate: files => {
        const hasDockerignore = files.some(f => {
          if (!path.basename(f.relPath).toLowerCase().includes('dockerignore')) return false;
          const lines = f.content
            .split(/\r?\n/)
            .map(l => l.trim())
            .filter(l => l && !l.startsWith('#'));
          const excludesEnv = lines.some(l => l === '*' || /^(\*\*\/)?\.env(\*|$)/.test(l));
          // "!.env" vuelve a incluir el secreto en el contexto de build.
          const reincludesEnv = lines.some(l => /^!.*\.env/.test(l));
          return excludesEnv && !reincludesEnv;
        });
        const hasFixedDockerfile = files.some(f => {
          if (!belongsToReto(f, '04', /RETO\s*4|leak/i, true)) return false;
          const code = stripComments(f.content);
          return /COPY\s+(--chown=\S+\s+)?app\.py/i.test(code) && !/COPY\s+\.\s+\./i.test(code);
        });
        return hasDockerignore || hasFixedDockerfile;
      }
    },
    {
      id: '05',
      name: '05-puerto-y-host-desalineado',
      validate: files =>
        files.some(f => {
          // Solo archivos del reto 05: el app.py de los retos 02, 03 y 04 ya escucha en
          // 0.0.0.0:8080 y aprobaba este reto sin tocarlo.
          if (!belongsToReto(f, '05', /RETO\s*5/i, true)) return false;
          const code = stripComments(f.content);
          const hostLine = code.match(/^\s*HOST\s*=\s*(.+)$/m);
          const hostOk = hostLine
            ? /0\.0\.0\.0|["']{2}/.test(hostLine[1])
            : /HTTPServer\(\(\s*["'](0\.0\.0\.0)?["']/.test(code);
          const portOk = /^\s*PORT\s*=.*\b8080\b/m.test(code) || /HTTPServer\(\([^)]*\b8080\b/.test(code);
          return hostOk && portOk;
        })
    }
  ]
};
