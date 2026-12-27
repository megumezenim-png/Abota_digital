// Tratamento centralizado de erros
function notFound(req, res) {
  res.status(404).json({ message: 'Recurso não encontrado.' });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  console.error('Erro:', err);

  // Erro de chave duplicada no MySQL (ER_DUP_ENTRY)
  if (err.code === 'ER_DUP_ENTRY') {
    return res.status(409).json({ message: 'Registo duplicado: o valor já existe.' });
  }

  // Erro de chave estrangeira (FK)
  if (err.code === 'ER_ROW_IS_REFERENCED_2' || err.code === 'ER_NO_REFERENCED_ROW_2') {
    return res.status(409).json({ message: 'Operação inválida por restrição de dados relacionados.' });
  }

  const status = err.status || 500;
  res.status(status).json({ message: err.message || 'Erro interno do servidor.' });
}

module.exports = { notFound, errorHandler };
