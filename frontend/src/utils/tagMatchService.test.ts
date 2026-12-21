import {expect,it} from 'vitest';
import {matchBestTag} from './tagMatchService';
it('uses only saved Laya confidences and stays stable across polling',()=>{
 const note={title:'无关键词',match:{rubricVersion:'native-label-v1',topics:[{topic:'科技',confidence:0.87},{topic:'财经',confidence:0.23}]}};
 const first=matchBestTag(note,['科技','财经']);
 for(let i=0;i<30;i++)expect(matchBestTag(JSON.parse(JSON.stringify(note)),['科技','财经'])).toEqual(first);
 expect(first?.confidence).toBe(87);expect(first?.bestTag.name).toBe('科技');
});
it('never invents a confidence when Laya has not returned one',()=>{
 expect(matchBestTag({title:'科技 股票 人工智能'})).toBeNull();
 expect(matchBestTag({match:{rubricVersion:'native-label-v1',topics:[{topic:'科技',confidence:NaN}]}})).toBeNull();
});
it('preserves a real zero confidence',()=>{expect(matchBestTag({match:{rubricVersion:'native-label-v1',topics:[{topic:'科技',confidence:0}]}})?.confidence).toBe(0);});
