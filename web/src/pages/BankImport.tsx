import { useMemo, useState, type ChangeEvent } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '../store/Store'
import { useFeedback } from '../components/feedback'
import { buildingBalances } from '../lib/finance'
import { fmtDate, tl, todayISO, uid, unitLabel } from '../lib/format'
import { FUNDS, FUND_LIST } from '../lib/funds'
import { isDuplicate, matchRow, parseStatement, sampleStatement, type ColumnMap, type Match } from '../lib/bank'
import { BuildingSelect, Empty, Field, PageHead, Stat } from '../components/ui'
import type { Fund } from '../types'

type Account = Fund | 'auto'

interface Decision {
  include: boolean
  unitId: string
  fund: Fund
}

/** Dosyayı önce UTF-8, Türkçe karakterler bozuksa Windows-1254 olarak okur (eski banka dosyaları) */
async function readText(file: File) {
  const buf = await file.arrayBuffer()
  const utf = new TextDecoder('utf-8').decode(buf)
  return utf.includes('�') ? new TextDecoder('windows-1254').decode(buf) : utf
}

export default function BankImport() {
  const { state, add } = useStore()
  const { toast, ask } = useFeedback()
  const [bId, setBId] = useState(state.buildings[0]?.id ?? '')
  const [account, setAccount] = useState<Account>('auto')
  const [text, setText] = useState('')
  const [fileName, setFileName] = useState('')
  const [override, setOverride] = useState<ColumnMap | undefined>()
  const [decisions, setDecisions] = useState<Record<string, Decision>>({})

  const building = state.buildings.find((b) => b.id === bId)
  const units = useMemo(
    () =>
      state.units
        .filter((u) => u.buildingId === bId)
        .sort((x, y) => x.block.localeCompare(y.block) || Number(x.no) - Number(y.no) || x.no.localeCompare(y.no)),
    [state.units, bId],
  )
  const balances = useMemo(() => (building ? buildingBalances(state, building) : new Map()), [state, building])
  // Son aidat tahakkuku (tutar eşleşmesi için)
  const monthly = useMemo(() => {
    const m = new Map<string, { period: string; amount: number }>()
    for (const c of state.charges) {
      if (c.buildingId !== bId || c.type !== 'aidat') continue
      const cur = m.get(c.unitId)
      if (!cur || c.period > cur.period) m.set(c.unitId, { period: c.period, amount: c.amount })
    }
    return new Map([...m].map(([k, v]) => [k, v.amount]))
  }, [state.charges, bId])

  const parsed = useMemo(() => (text.trim() ? parseStatement(text, override) : null), [text, override])
  const incoming = useMemo(() => parsed?.rows.filter((r) => r.amount > 0) ?? [], [parsed])
  const outgoing = (parsed?.rows.length ?? 0) - incoming.length

  const auto = useMemo(() => {
    const m = new Map<string, Match | null>()
    if (building) for (const r of incoming) m.set(r.ref, matchRow(r, building, units, balances, monthly, account))
    return m
  }, [incoming, building, units, balances, monthly, account])

  const rows = incoming.map((r) => {
    const match = auto.get(r.ref) ?? null
    const preset = match && match.confidence !== 'low' ? match.unitId : ''
    const d = decisions[r.ref]
    const unitId = d?.unitId ?? preset
    const dup = isDuplicate(r, unitId || null, state.payments)
    const fund = d?.fund ?? match?.fund ?? (account === 'auto' ? 'isletme' : account)
    const include = d?.include ?? (!!unitId && !dup)
    return { r, match, unitId, fund, include: include && !!unitId, dup }
  })
  const selected = rows.filter((x) => x.include)
  const matched = rows.filter((x) => x.unitId).length

  const setD = (ref: string, patch: Partial<Decision>, base: (typeof rows)[number]) =>
    setDecisions({ ...decisions, [ref]: { include: base.include, unitId: base.unitId, fund: base.fund, ...patch } })

  const reset = () => {
    setText('')
    setFileName('')
    setOverride(undefined)
    setDecisions({})
  }

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    if (!f) return
    if (/\.xlsx?$/i.test(f.name)) {
      toast('Excel dosyasını "CSV olarak kaydet" ile kaydedin ya da hücreleri kopyalayıp aşağıdaki kutuya yapıştırın.')
      e.target.value = ''
      return
    }
    reset()
    setText(await readText(f))
    setFileName(f.name)
    e.target.value = ''
  }

  const save = async () => {
    if (!building || !selected.length) return
    const total = selected.reduce((s, x) => s + x.r.amount, 0)
    if (!(await ask(`${selected.length} tahsilat (${tl(total)}) ${building.name} için kaydedilecek. Onaylıyor musunuz?`, { confirmLabel: 'Kaydet' }))) return
    add(
      'payments',
      ...selected.map((x) => ({
        id: uid(),
        buildingId: building.id,
        unitId: x.unitId,
        date: x.r.date,
        amount: x.r.amount,
        method: 'havale' as const,
        note: `Banka: ${x.r.description}`.slice(0, 140),
        fund: x.fund,
        bankRef: x.r.ref,
      })),
    )
    toast(`${selected.length} tahsilat kaydedildi`)
    reset()
  }

  const colSelect = (key: keyof ColumnMap, label: string, optional = false) =>
    parsed && (
      <Field label={label}>
        <select value={parsed.columns[key]} onChange={(e) => setOverride({ ...parsed.columns, [key]: Number(e.target.value) })}>
          <option value={-1}>{optional ? '— yok —' : 'Seçiniz…'}</option>
          {parsed.header.map((h, i) => (
            <option key={i} value={i}>{h || `Sütun ${i + 1}`}</option>
          ))}
        </select>
      </Field>
    )

  if (!state.buildings.length) return <Empty>Önce bir bina ekleyin.</Empty>

  return (
    <>
      <PageHead
        title="Banka Hareketleri"
        sub="Bina hesabının ekstresini yükleyin; kimin ödediği açıklamadaki daire no ve isimden otomatik bulunur."
      />

      <section className="card">
        <div className="form-grid">
          <Field label="Bina">
            <BuildingSelect
              value={bId}
              onChange={(v) => {
                setBId(v)
                setDecisions({})
              }}
              buildings={state.buildings}
            />
          </Field>
          <Field label="Ekstre hangi hesaba ait?">
            <select
              value={account}
              onChange={(e) => {
                setAccount(e.target.value as Account)
                setDecisions({})
              }}
            >
              <option value="auto">Tek hesap: her ödemenin hesabını otomatik belirle</option>
              <option value="isletme">İşletme (aidat) hesabı {building?.iban ? `· ${building.iban}` : ''}</option>
              <option value="demirbas">Demirbaş hesabı {building?.demirbasIban ? `· ${building.demirbasIban}` : ''}</option>
            </select>
            <small className="hint">
              {account === 'auto'
                ? 'Açıklamada "demirbaş" geçiyorsa, tutar demirbaş borcuna eşitse ya da kiracısı olan dairede kat maliki ödediyse demirbaşa sayılır.'
                : `Tüm gelen ödemeler ${FUNDS[account]} hesabına işlenir.`}
            </small>
          </Field>
        </div>

        {!parsed ? (
          <div className="bank-drop" style={{ marginTop: 14 }}>
            <b>Ekstre dosyasını seçin (CSV / TXT)</b>
            <input type="file" accept=".csv,.txt,.tsv,.xls,.xlsx" onChange={onFile} />
            <span className="muted small">ya da internet şubesindeki/Excel'deki satırları kopyalayıp buraya yapıştırın</span>
            <textarea rows={5} placeholder={'Tarih;Açıklama;Tutar\n05.12.2026;FAST GELEN AHMET YILMAZ A BLOK DAIRE 5 AIDAT;1.500,00'} onChange={(e) => setText(e.target.value)} />
            {building && (
              <button className="btn small" onClick={() => setText(sampleStatement(building, units, balances, todayISO()))}>
                Demo: bu bina için örnek ekstre oluştur
              </button>
            )}
          </div>
        ) : (
          <div className="row" style={{ marginTop: 14, justifyContent: 'space-between' }}>
            <span className="muted small">
              {fileName || 'Yapıştırılan metin'} · {parsed.rows.length} hareket okundu
              {outgoing > 0 && ` · ${outgoing} giden hareket atlandı (giderleri Giderler sayfasından girin)`}
            </span>
            <button className="btn small ghost" onClick={reset}>Başka ekstre yükle</button>
          </div>
        )}
      </section>

      {parsed && (parsed.errors.length > 0 || override) && (
        <section className="card">
          <div className="card-head"><h2>Sütunlar</h2></div>
          {parsed.errors.slice(0, 5).map((e) => (
            <div key={e} className="alert warn">{e}</div>
          ))}
          <div className="form-grid">
            {colSelect('date', 'Tarih')}
            {colSelect('description', 'Açıklama')}
            {colSelect('amount', 'Tutar (eksi = giden)', true)}
            {colSelect('credit', 'Alacak / gelen', true)}
            {colSelect('debit', 'Borç / giden', true)}
          </div>
        </section>
      )}

      {parsed && incoming.length > 0 && (
        <>
          <div className="stats">
            <Stat label="Gelen ödeme" value={incoming.length} hint={tl(incoming.reduce((s, r) => s + r.amount, 0))} />
            <Stat label="Daire bulundu" value={`${matched} / ${incoming.length}`} tone={matched < incoming.length ? 'warn' : 'good'} />
            <Stat label="Zaten kayıtlı" value={rows.filter((x) => x.dup).length} />
            <Stat label="Kaydedilecek" value={selected.length} hint={tl(selected.reduce((s, x) => s + x.r.amount, 0))} />
          </div>
          <section className="card">
            <div className="card-head">
              <h2>Eşleştirme</h2>
              <div className="row">
                {!parsed.errors.length && !override && (
                  <button className="btn small ghost" onClick={() => setOverride(parsed.columns)}>Sütunları düzenle</button>
                )}
                <button className="btn primary" disabled={!selected.length} onClick={save}>
                  {selected.length} tahsilatı kaydet
                </button>
              </div>
            </div>
            <table>
              <thead>
                <tr>
                  <th></th>
                  <th>Tarih</th>
                  <th>Açıklama</th>
                  <th className="num">Tutar</th>
                  <th>Daire</th>
                  <th>Hesap</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((x) => {
                  const u = units.find((y) => y.id === x.unitId)
                  const bal = u && balances.get(u.id)
                  return (
                    <tr key={x.r.ref + x.r.line} className={x.include ? '' : 'row-off'}>
                      <td>
                        <input
                          type="checkbox"
                          aria-label="Kaydet"
                          checked={x.include}
                          disabled={!x.unitId}
                          onChange={(e) => setD(x.r.ref, { include: e.target.checked }, x)}
                        />
                      </td>
                      <td>{fmtDate(x.r.date)}</td>
                      <td>
                        {x.r.description}
                        <div className="small">
                          {x.dup ? (
                            <span className="conf mid">Bu ödeme zaten kayıtlı görünüyor</span>
                          ) : x.match ? (
                            <span className={`conf ${x.match.confidence}`} title={`Puan ${x.match.score}`}>
                              {x.match.confidence === 'high' ? 'Kesin eşleşme' : x.match.confidence === 'mid' ? 'Muhtemel eşleşme' : 'Zayıf eşleşme, kontrol edin'}
                              {x.match.ambiguous && ' (birden çok aday)'} · {x.match.reasons.join(', ')}
                            </span>
                          ) : (
                            <span className="conf low">Daire bulunamadı, elle seçin</span>
                          )}
                        </div>
                      </td>
                      <td className="num"><b>{tl(x.r.amount)}</b></td>
                      <td>
                        <select value={x.unitId} onChange={(e) => setD(x.r.ref, { unitId: e.target.value, include: !!e.target.value }, x)}>
                          <option value="">Seçiniz…</option>
                          {units.map((y) => (
                            <option key={y.id} value={y.id}>
                              {unitLabel(y)} — {y.owner.name || 'İsimsiz'}{y.tenant ? ` / ${y.tenant.name}` : ''}
                            </option>
                          ))}
                        </select>
                        {u && bal && (
                          <div className="muted small">
                            Borç: işletme {tl(Math.max(0, bal.funds.isletme.total))} · demirbaş {tl(Math.max(0, bal.funds.demirbas.total))} ·{' '}
                            <Link to={`/panel/daire/${u.id}`}>ekstre</Link>
                          </div>
                        )}
                      </td>
                      <td>
                        <select value={x.fund} onChange={(e) => setD(x.r.ref, { fund: e.target.value as Fund }, x)}>
                          {FUND_LIST.map((f) => (
                            <option key={f} value={f}>{FUNDS[f]}</option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </section>
        </>
      )}
      {parsed && !incoming.length && !parsed.errors.length && <Empty>Ekstrede hesaba gelen ödeme yok.</Empty>}

      <section className="card">
        <div className="card-head"><h2>Nasıl çalışır?</h2></div>
        <ul className="muted small" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.7 }}>
          <li>Bankanızın internet şubesinden hesap hareketlerini CSV/TXT olarak indirin ya da Excel'deki satırları kopyalayıp yapıştırın.</li>
          <li>Tarih, açıklama ve tutar sütunları otomatik bulunur. Bulunamazsa sütunları elle seçebilirsiniz.</li>
          <li>Her gelen ödeme için açıklamadaki blok/daire no ("A Blok Daire 5", "A-5", "No 5") ve kat maliki ya da kiracının adı aranır. Tutar, dairenin borcuna eşitse eşleşme güçlenir.</li>
          <li>Önceden aktarılmış satırlar ve elle girilmiş aynı gün/tutar ödemeler "zaten kayıtlı" olarak işaretlenir ve kaydedilmez.</li>
          <li>Kaydedilen ödemeler normal tahsilat gibi en eski borçtan kapatılır, makbuzu da oluşur.</li>
          <li>Bankaya doğrudan bağlanıp hareketleri otomatik çekmek için bir sunucu (backend) gerekir. Bu adım yol haritasında.</li>
        </ul>
      </section>
    </>
  )
}
