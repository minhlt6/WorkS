import { useEffect, useState } from 'react';
import {
  CV_LAYOUT_DEFINITIONS,
  localizeCvLayout,
  type CvLayoutStyle,
  type SeafarerCvDocument,
} from '@crewlink/maritime-constants';
import { useI18n } from '../../store/language.store';
import { Button, Dialog, Row, Segmented, useCopy } from '../../ui';
import { CvPreview } from './CvPreview';
import { printCv } from './exportCv';

/** Xem CV của ứng viên: đổi bố cục, in, đóng. */
export function CvDialog({
  cv,
  title,
  canChangeLayout,
  onClose,
}: {
  cv: SeafarerCvDocument | null;
  title: string;
  canChangeLayout?: boolean;
  onClose: () => void;
}) {
  const { language, dict } = useI18n();
  const c = useCopy();
  const [layout, setLayout] = useState<CvLayoutStyle | null>(null);
  useEffect(() => setLayout(null), [cv]);
  const shown = cv && layout ? { ...cv, layoutStyle: layout } : cv;
  return (
    <Dialog
      visible={cv !== null}
      title={title}
      onClose={onClose}
      width={810}
      toolbar={
        <Row wrap style={{ justifyContent: 'space-between' }}>
          {canChangeLayout && shown ? (
            <Segmented
              value={shown.layoutStyle}
              onChange={setLayout}
              items={CV_LAYOUT_DEFINITIONS.map((l) => ({
                key: l.id,
                label: localizeCvLayout(l, language).shortName.split(' / ')[0]!,
              }))}
            />
          ) : null}
          <Row style={{ marginLeft: 'auto' }}>
            <Button
              kind="secondary"
              size="sm"
              icon="printer"
              label={c('print')}
              onPress={() => shown && printCv(shown, language)}
            />
            <Button kind="ghost" size="sm" label={dict.header.close} onPress={onClose} />
          </Row>
        </Row>
      }
    >
      {shown && <CvPreview cv={shown} />}
    </Dialog>
  );
}
