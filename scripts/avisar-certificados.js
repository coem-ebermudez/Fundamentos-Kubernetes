// Solo PR fusionados del titular con entregas en su propia carpeta.
module.exports = async function avisar({github, context, core}, {id, usuario, carpeta}) {
  if (!/^KCF-[A-F0-9]{32}$/.test(id) || !/^[a-z0-9-]{1,39}$/.test(usuario) ||
      carpeta.toLowerCase() !== usuario) throw Error('Credencial inválida');
  const repo = context.repo;
  const marker = `<!-- certificado-${id} -->`;
  const raiz = `aportes-comunidad/soluciones-retos/${carpeta}/`;
  let elegido;
  const solicitudes = github.paginate.iterator(github.rest.pulls.list, {
    ...repo, state: 'closed', base: 'main', sort: 'updated', direction: 'desc', per_page: 100
  });
  for await (const pagina of solicitudes) {
    for (const pr of pagina.data) {
      if (!pr.merged_at || pr.user?.login.toLowerCase() !== usuario) continue;
      const files = await github.paginate(github.rest.pulls.listFiles, {...repo, pull_number: pr.number});
      if (!files.some(f => f.filename.startsWith(raiz + 'semana-'))) continue;
      const target = {...repo, issue_number: pr.number};
      const comments = await github.paginate(github.rest.issues.listComments, target);
      if (comments.some(c => c.user?.login === 'github-actions[bot]' && c.body?.includes(marker))) return;
      elegido ||= target;
    }
  }
  if (elegido) {
    const url = `https://edwinbermudez91.github.io/Fundamentos-Kubernetes/certificados/${id}/`;
    await github.rest.issues.createComment({...elegido,
      body: `${marker}\n🎓 @${usuario}, completaste los 32 retos. [Descarga y verifica tu certificado de participación](${url}).`
    });
    return;
  }
  core.warning(`Sin PR de entrega fusionado de @${usuario}. No se publicó ningún comentario.`);
};
