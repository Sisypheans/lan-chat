'use strict'
const MiniCssPlugin = require('mini-css-extract-plugin');

exports.cssLoaders = function (options) {
    options = options || {}

    const cssLoader = {
        loader: 'css-loader',
        options: {
            sourceMap: options.sourceMap
        }
    }

    const postcssLoader = {
        loader: 'postcss-loader',
        options: {
            sourceMap: options.sourceMap
        }
    }

    // Loaders execute right to left: preprocessor -> postcss -> css-loader -> emit.
    function generateLoaders(loader, loaderOptions) {
        const loaders = [cssLoader, postcssLoader]

        if (loader) {
            loaders.push({
                loader: loader + '-loader',
                options: Object.assign({}, loaderOptions, {
                    sourceMap: options.sourceMap
                })
            })
        }

        // 当配置信息中开启此项时，启用css分离压缩
        // 这一项在生产环境时，是默认开启的
        if (options.extract) {
            return [MiniCssPlugin.loader].concat(loaders)
        }
        return ['style-loader'].concat(loaders)
    }

    const compression = {
        sassOptions: {
            style: options.minifyCss ? 'compressed' : 'expanded'
        }
    }

    return {
        css: generateLoaders(),
        postcss: generateLoaders(),
        sass: generateLoaders('sass', { sassOptions: Object.assign({ indentedSyntax: true }, compression.sassOptions) }),
        scss: generateLoaders('sass', compression),
        stylus: generateLoaders('stylus', { stylusOptions: { compress: options.minifyCss } }),
        styl: generateLoaders('stylus', { stylusOptions: { compress: options.minifyCss } })
    }
}

// 根据上面的函数遍历出来的各个css预处理器的loader进行最后的拼装
exports.styleLoaders = function (options) {
    const output = []
    const loaders = exports.cssLoaders(options)


    for (const extension in loaders) {
        const loader = loaders[extension]
        output.push({
            test: new RegExp('\\.' + extension + '$'),
            use: loader
        })
    }

    return output
}
