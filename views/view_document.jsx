const React = require('react');

module.exports = function ViewDocument({ filename }) {
    return (
        <html lang="en">
            <head>
                <meta charSet="UTF-8" />
                <meta name="viewport" content="width=device-width, initial-scale=1.0" />
                <title>View Document</title>
                <style>{`
                    body, html {
                        margin: 0;
                        padding: 0;
                        height: 100%;
                        overflow: hidden;
                    }

                    iframe {
                        border: none;
                        width: 100%;
                        height: 100%;
                    }
                `}</style>
            </head>
            <body>
                <iframe src={`/uploads/${encodeURIComponent(filename)}`}></iframe>
            </body>
        </html>
    );
};
