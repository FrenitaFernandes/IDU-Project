const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');

require('@babel/register').default({
    babelrc: false,
    configFile: false,
    extensions: ['.jsx'],
    presets: [[require.resolve('@babel/preset-react'), { runtime: 'classic' }]]
});

module.exports = function renderReactView(filePath, options, callback) {
    try {
        const View = require(filePath);
        const markup = renderToStaticMarkup(React.createElement(View, options));
        callback(null, `<!doctype html>${markup}`);
    } catch (error) {
        callback(error);
    }
};
