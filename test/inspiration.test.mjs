import assert from 'node:assert/strict';
import { test } from 'node:test';
import { candidates } from '../utils/inspiration.ts';

test('提取自定义商品、去除否定和重复项', () => {
  assert.deepEqual(candidates('我想要紫藤花瀑布、睡莲桌花，不要玫瑰，睡莲桌花'), ['紫藤花瀑布','睡莲桌花']);
  assert.deepEqual(candidates('不要红玫瑰，也不想要拱门'), []);
  assert.deepEqual(candidates('我想要一场莫奈花园风格的婚礼，有紫藤花、睡莲'), ['莫奈花园风格的婚礼','紫藤花','睡莲']);
});
