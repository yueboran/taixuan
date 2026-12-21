// @vitest-environment jsdom
import React from 'react';
import {it,expect,vi,afterEach} from 'vitest';
import {render,screen,fireEvent,cleanup,waitFor} from '@testing-library/react';
import {UncertainTagPicker} from './UncertainTagPicker';
afterEach(cleanup);
it('offers grouped multi-select and saves only explicitly checked candidates',async()=>{
 const save=vi.fn(async()=>true);render(<UncertainTagPicker candidates={[{topic:'科技 / AI',confidence:0.462},{topic:'科技 / 前端开发',confidence:0.56}]} confirmed={[]} onSave={save} busy={false}/>);
 fireEvent.click(screen.getByText(/待确认标签/));expect(screen.getByText('判断置信度 46.2%')).toBeTruthy();
 fireEvent.click(screen.getByRole('checkbox',{name:/前端开发/}));fireEvent.click(screen.getByRole('button',{name:'保存人工确认'}));
 await waitFor(()=>expect(save).toHaveBeenCalledWith(['科技 / 前端开发']));expect(await screen.findByRole('status')).toHaveProperty('textContent','已保存人工确认标签');
});
