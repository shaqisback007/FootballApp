function createMockRes() {
  const res = {
    statusCode: 200,
    body: undefined,
  };
  res.status = function (code) {
    res.statusCode = code;
    return res;
  };
  res.json = function (payload) {
    res.body = payload;
    return res;
  };
  res.end = function () {
    return res;
  };
  return res;
}

module.exports = { createMockRes };
