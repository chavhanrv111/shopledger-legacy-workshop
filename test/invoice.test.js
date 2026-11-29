'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var pricing = require('../lib/pricing');
var tax = require('../lib/tax');
var invoice = require('../lib/invoice');

function item(overrides) {
  var result = { id: 1, name: 'Rice', sku: 'RICE-1', hsn: '1006', price: 100, qty: 1 };
  Object.keys(overrides || {}).forEach(function (key) { result[key] = overrides[key]; });
  return result;
}

test('tax resolves HSN slabs and splits an odd cent across CGST and SGST', function () {
  assert.equal(tax.getRateForItem(item()), 0.05);
  assert.deepEqual(tax.splitCgstSgst(1.01), { cgst: 0.51, sgst: 0.5 });
});

test('pricing applies GST to the proportionally discounted taxable line', function () {
  var result = pricing.computeTotals([item()], 'WELCOME');
  assert.deepEqual(result, {
    subtotal: 100,
    discount: 5,
    taxable: 95,
    tax: 4.75,
    cgst: 2.38,
    sgst: 2.37,
    total: 99.75,
    lines: [{ id: 1, name: 'Rice', hsn: '1006', gstPercent: 5, gross: 100, discount: 5, taxable: 95, tax: 4.75, net: 99.75 }]
  });
});

test('invoice uses the HSN GST slab used when the order was priced', function () {
  var result = invoice.computeInvoiceFigures({ items: [item()] });
  assert.deepEqual({ subtotal: result.subtotal, tax: result.tax, cgst: result.cgst, sgst: result.sgst, total: result.total, gstPercent: result.rows[0].gstPercent },
    { subtotal: 100, tax: 5, cgst: 2.5, sgst: 2.5, total: 105, gstPercent: 5 });
});

test('invoice applies the same proportional coupon discount and GST as order pricing', function () {
  var result = invoice.computeInvoiceFigures({ items: [item()], coupon: 'WELCOME' });
  assert.deepEqual({ discount: result.discount, tax: result.tax, cgst: result.cgst, sgst: result.sgst, total: result.total },
    { discount: 5, tax: 4.75, cgst: 2.38, sgst: 2.37, total: 99.75 });
});

test('invoice line GST reflects its apportioned coupon discount', function () {
  var result = invoice.computeInvoiceFigures({ items: [item()], coupon: 'WELCOME' });
  assert.equal(result.rows[0].lineTax, 4.75);
  assert.equal(result.rows[0].gstPercent, 5);
});

test('invoice total matches the stored order total without a reconciliation notice', function () {
  var html = invoice.render({ id: 7, date: '2026-11-29', items: [item()], subtotal: 100, discount: 5, tax: 4.75, total: 99.75, coupon: 'WELCOME' });
  assert.ok(html.includes('99.75'));
  assert.equal(html.includes('Accountant Reconciliation Notice'), false);
});

