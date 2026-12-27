import { Link, useParams } from 'react-router-dom';
import { APP_ROUTES } from '../constants/routes';
import { COMPANY } from '../constants/company';

const sections = {
  privacy: {
    title: 'Política de privacidade',
    intro: 'Esta política explica como a ABOTA Digital recolhe, utiliza, protege e elimina dados pessoais.',
    items: [
      ['Responsável pelo tratamento', `${COMPANY.tradeName}, ${COMPANY.address}, ${COMPANY.country}. Contacto: ${COMPANY.email}. NIF/Identificação fiscal: ${COMPANY.taxId}.`],
      ['Dados recolhidos', 'Podemos tratar nome, nome de utilizador, endereço de email, telefone, fotografia de perfil, dados do grupo, contribuições, pagamentos e informações técnicas necessárias à segurança da conta.'],
      ['Finalidades', 'Criar e gerir contas e grupos; permitir a comunicação entre participantes; processar subscrições e pagamentos; emitir faturas; prevenir fraude e abuso; cumprir obrigações legais.'],
      ['Base jurídica', 'Execução do serviço solicitado, cumprimento de obrigações legais, interesses legítimos de segurança e, quando aplicável, consentimento.'],
      ['Partilha de dados', 'Os dados podem ser processados por fornecedores tecnológicos estritamente necessários, como alojamento, bases de dados e prestadores de pagamento. Não vendemos dados pessoais.'],
      ['Conservação', 'Os dados são conservados enquanto a conta estiver ativa e pelo período exigido por legislação fiscal, contabilística ou de segurança.'],
      ['Direitos', 'Pode solicitar acesso, retificação, apagamento, oposição, limitação e portabilidade dos seus dados, bem como retirar consentimentos, através do contacto indicado acima.'],
      ['Segurança', 'Aplicamos medidas técnicas e organizativas adequadas, incluindo controlo de acessos, encriptação de dados sensíveis, autenticação segura e proteção contra acessos indevidos.']
    ]
  },
  terms: {
    title: 'Termos de uso',
    intro: 'Ao utilizar a ABOTA Digital, o utilizador aceita estes termos e assume responsabilidade pelo uso adequado da plataforma.',
    items: [
      ['Uso da plataforma', 'A ABOTA Digital permite organizar grupos de contribuições e acompanhar pagamentos. O utilizador deve fornecer informações verdadeiras e manter as credenciais protegidas.'],
      ['Conta e subscrição', 'O utilizador é responsável pelas atividades realizadas na sua conta. Planos pagos renovam-se automaticamente até serem cancelados antes da próxima data de renovação.'],
      ['Pagamentos e cancelamento', 'Os valores aplicáveis são apresentados antes da contratação. Pode cancelar a subscrição através da página Planos ou pelo portal de faturação. O cancelamento pode impedir a renovação, sem efeitos retroativos sobre pagamentos já realizados.'],
      ['Regras dos grupos', 'Administradores e participantes devem respeitar as regras internas, a legislação aplicável e os direitos dos restantes membros.'],
      ['Utilização proibida', 'É proibido tentar explorar vulnerabilidades, introduzir malware, usar a plataforma para fraude, falsificação, lavagem de dinheiro ou outras atividades ilícitas.'],
      ['Disponibilidade', 'Esforçamo-nos por manter o serviço disponível, mas não garantimos funcionamento ininterrupto. Podem existir manutenção, falhas técnicas ou atualização.'],
      ['Limitação de responsabilidade', 'A plataforma não substitui aconselhamento jurídico ou financeiro. Os organizadores dos grupos são responsáveis pelas decisões e pelos fundos geridos fora da plataforma.'],
      ['Alterações e contacto', 'Estes termos podem ser atualizados. Para dúvidas ou pedidos relacionados com a conta, contacte: ' + COMPANY.email + '.']
    ]
  },
  cookies: {
    title: 'Política de cookies',
    intro: 'A presente página explica os cookies e tecnologias semelhantes utilizadas pela ABOTA Digital.',
    items: [
      ['Cookies necessários', 'Usados para autenticação, segurança, preferência de idioma ou tema e funcionamento básico da plataforma. Não podem ser desativados pela aplicação sem afetar o serviço.'],
      ['Preferências', 'Permitem lembrar opções como tema claro ou escuro e consentimento de cookies.'],
      ['Cookies analíticos', 'Caso sejam adicionados, serão usados apenas após consentimento para compreender o uso da plataforma e melhorar o serviço.'],
      ['Cookies de marketing', 'A ABOTA Digital não utiliza cookies publicitários por defeito. Qualquer integração futura deve ser declarada e submetida ao seu consentimento quando exigido.'],
      ['Gestão do consentimento', 'Pode aceitar ou rejeitar cookies opcionais no banner inicial e alterar a preferência mais tarde através do link “Cookies” no rodapé.'],
      ['Armazenamento local', 'Além de cookies, podemos guardar no navegador informações essenciais como sessão, preferência de tema e grupos selecionados.']
    ]
  }
};

export default function Legal() {
  const { type = 'privacy' } = useParams();
  const page = sections[type] || sections.privacy;

  return (
    <main className="min-h-[100dvh] bg-[#f4ecd8] px-4 py-10">
      <article className="mx-auto max-w-3xl rounded-3xl glass p-6 sm:p-10">
        <div className="mb-8 flex flex-wrap gap-2 text-sm">
          <Link to={APP_ROUTES.privacy} className="text-slate-600 underline">Privacidade</Link>
          <span>·</span>
          <Link to={APP_ROUTES.terms} className="text-slate-600 underline">Termos</Link>
          <span>·</span>
          <Link to={APP_ROUTES.cookies} className="text-slate-600 underline">Cookies</Link>
        </div>
        <h1 className="text-3xl font-bold">{page.title}</h1>
        <p className="mt-3 text-slate-600">{page.intro}</p>
        <p className="mt-2 text-xs text-slate-500">Última atualização: 12 de dezembro de 2026</p>
        <div className="mt-8 space-y-6">
          {page.items.map(([title, text]) => (
            <section key={title}>
              <h2 className="font-semibold">{title}</h2>
              <p className="mt-1 text-sm leading-6 text-slate-600">{text}</p>
            </section>
          ))}
        </div>
        <Link to={APP_ROUTES.login} className="mt-8 inline-block rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white">Voltar à aplicação</Link>
      </article>
    </main>
  );
}
