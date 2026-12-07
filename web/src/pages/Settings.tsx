import { useStore } from '../store/Store'
import { useFeedback } from '../components/feedback'
import { PageHead } from '../components/ui'
import { ROLES, useAuth } from '../auth/auth'

export default function Settings() {
  const { state, resetDemo, clearAll } = useStore()
  const { ask, toast } = useFeedback()
  const { user, can } = useAuth()

  const reset = async () => {
    if (!(await ask('Mevcut tüm veriler silinip örnek demo verisi yüklenecek. Devam edilsin mi?', { danger: true, confirmLabel: 'Demo verisini yükle' }))) return
    resetDemo()
    toast('Demo verisi yüklendi')
  }
  const clear = async () => {
    if (!(await ask('Tüm binalar, daireler, tahakkuklar, tahsilatlar ve giderler kalıcı olarak silinecek. Bu işlem geri alınamaz.', { danger: true, confirmLabel: 'Hepsini sil' }))) return
    clearAll()
    toast('Tüm veriler silindi')
  }

  return (
    <>
      <PageHead title="Ayarlar" />
      <section className="card">
        <div className="card-head"><h2>Veri</h2></div>
        <div className="kv">
          <span>Bina</span><b>{state.buildings.length}</b>
          <span>Daire</span><b>{state.units.length}</b>
          <span>Tahakkuk kaydı</span><b>{state.charges.length}</b>
          <span>Tahsilat kaydı</span><b>{state.payments.length}</b>
          <span>Gider kaydı</span><b>{state.expenses.length}</b>
        </div>
        <p className="muted small" style={{ marginTop: 12 }}>
          Veriler şu an yalnızca bu tarayıcıda saklanır. Tarayıcı verileri temizlenirse kayıtlar da silinir.
        </p>
      </section>
      <section className="card">
        <div className="card-head"><h2>Hesabım</h2></div>
        <div className="kv">
          <span>Ad</span><b>{user.name}</b>
          <span>Giriş telefonu</span><b>{user.phone}</b>
          <span>Rol</span><b>{ROLES[user.role]}</b>
        </div>
      </section>
      {can('data.reset') && <section className="card danger-zone">
        <div className="card-head"><h2>Tehlikeli işlemler</h2></div>
        <div className="danger-row">
          <div>
            <b>Demo verisini yükle</b>
            <p className="muted small">Mevcut veriyi siler, üç binalık örnek veriyi yeniden oluşturur.</p>
          </div>
          <button className="btn danger" onClick={reset}>Demo verisini yükle</button>
        </div>
        <div className="danger-row">
          <div>
            <b>Tüm verileri temizle</b>
            <p className="muted small">Bina, daire ve finans kayıtlarını siler; firmalar ve kullanıcılar korunur. Geri alınamaz.</p>
          </div>
          <button className="btn danger" onClick={clear}>Tüm verileri temizle</button>
        </div>
      </section>}
    </>
  )
}
