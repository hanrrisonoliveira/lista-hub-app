// Páginas da Fazenda de SP para os testes. Imitam a marcação real, com loja, pessoa e compra inventadas.
// Nunca use aqui uma nota de verdade: ela traz CPF e nome.

export const KEY = '35261212345678000195650010000012341123456788';
export const CPF = '123.456.789-09';
export const PERSON = 'Maria Exemplo';

export type FakeItem = {
  name: string;
  code: string;
  ean: string;
  qty: string;
  unit: string;
  total: string;
  discount: string;
  ncm: string;
};

export const ITEMS: FakeItem[] = [
  { name: 'REFRIGERANTE COLA 2L', code: '501', ean: '7894900011517', qty: '2,0000', unit: 'UN', total: '25,180', discount: '2,000', ncm: '22021000' },
  { name: 'BANANA NANICA KG', code: '77', ean: 'SEM GTIN', qty: '1,2500', unit: 'KG', total: '7,490', discount: '', ncm: '08039000' },
  { name: 'GOMA DE MASCAR', code: '9', ean: '96385074', qty: '1,0000', unit: 'UN', total: '1,500', discount: '', ncm: '17041000' },
];

function field(label: string, value: string) {
  return `<td><label>${label}</label>\n<span>${value}</span></td>`;
}

export function tabsPage(items: FakeItem[] = ITEMS) {
  const products = items
    .map(
      (item, i) => `
      <table class="toggle box"><tr>
        <td class="fixo-prod-serv-numero"><span>${i + 1}</span></td>
        <td class="fixo-prod-serv-descricao"><span>${item.name}</span></td>
        <td class="fixo-prod-serv-qtd"><span>${item.qty}</span></td>
        <td class="fixo-prod-serv-uc"><span>${item.unit}</span></td>
        <td class="fixo-prod-serv-vb"><span>${item.total}</span></td>
      </tr></table>
      <table class="toggable box"><tr><td><table class="box"><tr>
        ${field('Código do Produto', item.code)}
        ${field('Código NCM', item.ncm)}
        ${field('Valor do Desconto', item.discount)}
        ${field('Código EAN Comercial', item.ean)}
        ${field('Código EAN Tributável', item.ean)}
      </tr></table></td></tr></table>`,
    )
    .join('');
  return `<html><body>
    <div id="NFe" class="GeralXslt"><fieldset><table class="box"><tr>
      ${field('Número', '1234')}
      ${field('Data de Emissão', '05/12/2026 18:20:07-03:00')}
      ${field('Valor Total da Nota Fiscal', '32,170')}
      ${field('CPF', CPF)}
      ${field('Nome / Razão Social', PERSON)}
    </tr></table></fieldset></div>
    <div id="Emitente" class="GeralXslt"><fieldset><legend class="titulo-aba">Dados do Emitente</legend><table class="box"><tr>
      ${field('Nome / Razão Social', 'MERCADO EXEMPLO LTDA')}
      ${field('CNPJ', '12.345.678/0001-95')}
      ${field('Endereço', 'RUA DAS FLORES, 100')}
      ${field('Bairro / Distrito', 'CENTRO')}
      ${field('CEP', '13200-000')}
      ${field('Município', '3525904 - JUNDIAI')}
      ${field('UF', 'SP')}
    </tr></table></fieldset></div>
    <div id="DestRem" op="1" class="GeralXslt"><fieldset><legend class="titulo-aba">Dados do Destinatário</legend><table class="box"><tr>
      ${field('Nome / Razão Social', PERSON)}
      ${field('CPF', CPF)}
    </tr></table></fieldset></div>
    <div id="Prod" class="GeralXslt"><fieldset><legend class="titulo-aba">Dados dos Produtos e Serviços</legend><div>
      <table class="prod-serv-header box"><tr><td class="fixo-prod-serv-descricao"><label>Descrição</label></td></tr></table>
      ${products}
    </div></fieldset></div>
    <div id="Totais" class="GeralXslt"><fieldset><table class="box"><tr>
      ${field('Valor Total dos Produtos', '34,170')}
      ${field('Valor Total dos Descontos', '2,000')}
      ${field('Valor Total da NFe', '32,170')}
    </tr></table></fieldset></div>
    <div id="Inf" class="GeralXslt"></div>
  </body></html>`;
}

export function summaryPage({ discount = true }: { discount?: boolean } = {}) {
  const rows = ITEMS.map(
    (item, i) => `
      <tr id="Item + ${i + 1}">
        <td valign="top">
          <span class="txtTit">${item.name}</span>
          <span class="RCod">
            (Código:
            ${item.code}
            )
          </span><br>
          <span class="Rqtd"><strong>Qtde.:</strong>${item.qty.replace(/0+$/, '').replace(/,$/, '')}</span>
          <span class="RUN"><strong>UN: </strong>${item.unit}</span>
          <span class="RvlUnit"><strong>Vl. Unit.:</strong> 1,00</span>
        </td>
        <td align="right" valign="top" class="txtTit noWrap">Vl. Total<br><span class="valor">${item.total.slice(0, -1)}</span></td>
      </tr>`,
  ).join('');
  const totals = discount
    ? `<div id="linhaTotal"><label>Valor total R$:</label><span class="totalNumb">34,17</span></div>
       <div id="linhaTotal"><label>Descontos R$:</label><span class="totalNumb">2,00</span></div>`
    : '';
  return `<html><body><form method="post" id="ctl00">
    <input type="hidden" name="__EVENTTARGET" id="__EVENTTARGET" value="" />
    <input type="hidden" name="__VIEWSTATE" id="__VIEWSTATE" value="abc+/=&amp;123" />
    <input type="hidden" name="__VIEWSTATEGENERATOR" id="__VIEWSTATEGENERATOR" value="2CB5E186" />
    <input type="hidden" name="__EVENTVALIDATION" id="__EVENTVALIDATION" value="xyz" />
    <div id="conteudo">
      <div class="txtCenter">
        <div id="u20" class="txtTopo">MERCADO EXEMPLO LTDA</div>
        <div class="text">
          CNPJ:
          12.345.678/0001-95</div>
        <div class="text">RUA DAS FLORES
          ,
          100
          ,
          ,
          CENTRO
          ,
          JUNDIAI
          ,
          SP</div>
      </div>
      <table border="0" align="center" id="tabResult" class="filterable">${rows}</table>
      <div id="totalNota" class="txtRight">
        ${totals}
        <div id="linhaTotal" class="linhaShade"><label>Valor a pagar R$:</label><span class="totalNumb txtMax">${discount ? '32,17' : '34,17'}</span></div>
      </div>
    </div>
    <div id="infos" class="txtCenter"><ul><li>
      <strong>Número: </strong>1234<strong> Série: </strong>1<strong> Emiss&#227;o: </strong>05/12/2026 18:20:07
      - Via Consumidor
    </li></ul>
    <h4>Consumidor</h4><ul><li><strong>CPF: </strong>${CPF}</li><li><strong>Nome: </strong>${PERSON}</li></ul></div>
    <input type="button" name="btnVisualizarAbas" value="Visualizar em Abas" id="btnVisualizarAbas" />
  </form></body></html>`;
}
