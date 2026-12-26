type FinderLocationSheetProps = {
  t: (key: string) => string
  locationError: string
  manualLocation: string
  onManualLocationChange: (value: string) => void
  locationBusy: boolean
  onSendManual: () => void
  onClose: () => void
  onShare: () => void
}

export default function FinderLocationSheet({
  t, locationError, manualLocation, onManualLocationChange, locationBusy,
  onSendManual, onClose, onShare,
}: FinderLocationSheetProps) {
  return <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
    <section role="dialog" aria-modal="true" aria-labelledby="location-share-title" className="w-full max-w-md rounded-t-2xl bg-white p-5 pb-[max(env(safe-area-inset-bottom),20px)]">
      <h2 id="location-share-title" className="text-[18px] font-bold">{t("위치를 공유할까요?")}</h2>
      <p className="mt-2 text-[14px] leading-6 text-[#475467]">{t("지금 위치를 한 번만, 대략적으로 주인에게 보내요")}</p>
      {locationError && <div role="alert" className="mt-2 space-y-2 text-[13px] text-[#B42318]">
        <p>{locationError}</p>
        <label className="block text-left text-sm font-semibold text-[#344054]">{t("발견 장소를 글로 적기")}
          <input value={manualLocation} onChange={event => onManualLocationChange(event.target.value.slice(0, 200))} maxLength={200} placeholder={t("예: 서울역 2층 안내데스크")} className="mt-1 h-12 w-full rounded-xl border border-[#98A2B3] px-3 text-base text-[#191F28]" />
        </label>
        <button type="button" disabled={!manualLocation.trim() || locationBusy} onClick={onSendManual} className="min-h-11 w-full rounded-xl bg-[#1769E8] font-semibold text-white disabled:bg-[#D0D5DD] disabled:text-[#344054]">{t("글로 위치 보내기")}</button>
      </div>}
      <div className="mt-4 grid grid-cols-2 gap-2">
        <button type="button" disabled={locationBusy} onClick={onClose} className="min-h-12 rounded-xl border border-[#98A2B3] text-[14px] font-semibold text-[#344054]">{t("나중에")}</button>
        <button type="button" disabled={locationBusy} onClick={onShare} className="min-h-12 rounded-xl bg-[#1769E8] text-[14px] font-bold text-white disabled:bg-[#D0D5DD] disabled:text-[#344054] disabled:opacity-100">{locationBusy ? t("전송 중…") : t("허용하고 보내기")}</button>
      </div>
    </section>
  </div>
}
