'use strict';

const {
  stripComments,
  belongsToReto,
  KNOWN_NGINX_TAG,
  decomment,
  escapeRegExp
} = require('./comunes');

module.exports = {
  'semana-06': [
    {
      id: '01',
      name: '01-chart-metadata-roto',
      validate: files =>
        files.some(f => {
          const code = stripComments(f.content);
          // Solo la carpeta del reto 01: los Chart.yaml válidos de los otros retos daban el crédito.
          const isChart = (/chart\.ya?ml$/i.test(f.relPath) && belongsToReto(f, '01')) || /reto-01-chart/.test(code);
          const versionLine = (code.match(/^version:\s*(.+)$/m) || [])[1] || '';
          const validSemver = /^"?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:[-+][0-9A-Za-z.-]+)?"?\s*$/.test(versionLine.trim());
          return (
            isChart &&
            /apiVersion:\s*v2\b/.test(code) &&
            validSemver
          );
        })
    },
    {
      id: '02',
      name: '02-template-values-roto',
      validate: files =>
        files.some(f => {
          const code = stripComments(f.content);
          const isTpl = (/deployment\.ya?ml$/i.test(f.relPath) && belongsToReto(f, '02')) || /reto-02/.test(code);
          return (
            isTpl &&
            /image:\s*["']?[^"'\n]*\.Values\.image\.tag/.test(code) &&
            !/\.Values\.imagen\.tag/.test(code) &&
            !/\.Values\.foo\.tag/.test(code)
          );
        })
    },
    {
      id: '03',
      name: '03-template-indentacion-nindent',
      validate: files =>
        files.some(f => {
          const code = stripComments(f.content);
          const isTpl = (/deployment\.ya?ml$/i.test(f.relPath) && belongsToReto(f, '03')) || /reto-03/.test(code);
          return isTpl && /toYaml\s+\.Values\.resources\s*\|\s*nindent\s+12\b/.test(code);
        })
    },
    {
      id: '04',
      name: '04-service-port-mismatch',
      validate: files => {
        const reto04Files = files.filter(f => belongsToReto(f, '04'));
        const svcFile = reto04Files.find(f => /kind:\s*Service/.test(stripComments(f.content)));
        if (!svcFile) return false;
        const svcDecomp = decomment(svcFile.content);
        const fixedSvc = /selector:\s*\n\s*app:\s*reto-04-web\b/.test(svcDecomp);
        if (!fixedSvc) return false;

        const firstTarget = (svcDecomp.match(/targetPort:\s*["']?(\{\{[^}]+\}\}|[^\s"'\n]+)/) || [])[1] || '';
        const valuesFile = reto04Files.find(f => /values\.ya?ml$/i.test(f.relPath));
        const valTarget = valuesFile
          ? (decomment(valuesFile.content).match(/targetPort:\s*["']?([^\s"'\n]+)/) || [])[1] || ''
          : '';
        const resolvedTarget = firstTarget.includes('.Values.') ? valTarget : firstTarget;
        if (!resolvedTarget) return false;
        if (resolvedTarget === '80') return true;

        const depFile = reto04Files.find(f => /deployment\.ya?ml$/i.test(f.relPath));
        if (!depFile) return false;
        const depCode = stripComments(depFile.content);
        return new RegExp(`name:\\s*${escapeRegExp(resolvedTarget)}\\b`).test(
          (depCode.match(/ports:[\s\S]*/) || [''])[0]
        );
      }
    },
    {
      id: '05',
      name: '05-helm-hook-test-roto',
      validate: files =>
        files.some(f => {
          if (!belongsToReto(f, '05')) return false;
          const code = stripComments(f.content);
          return (
            /helm\.sh\/hook["']?:\s*test/.test(code) &&
            !code.includes('9999') &&
            /reto-05-svc\b/.test(code) &&
            (/\.Values\.service\.port/.test(code) || /:80\b/.test(code))
          );
        })
    },
    {
      id: '06',
      name: '06-helm-cli-upgrade-rollback',
      validate: files => {
        const fixedValues = files.some(f => {
          if (!belongsToReto(f, '06')) return false;
          const code = stripComments(f.content);
          return (
            /values-prod\.ya?ml$/i.test(f.relPath) &&
            KNOWN_NGINX_TAG.test((code.match(/tag:\s*["']?([^"'\s]+)/) || [])[1] || '') &&
            !code.includes('version-fantasma-999')
          );
        });
        const hasCliCommands = files.some(f => {
          if (!belongsToReto(f, '06')) return false;
          const code = f.content;
          return (
            /helm\s+install\b/.test(code) &&
            /helm\s+upgrade\b/.test(code) &&
            /helm\s+history\b/.test(code) &&
            /helm\s+rollback\b/.test(code)
          );
        });
        return fixedValues && hasCliCommands;
      }
    }
  ]
};
