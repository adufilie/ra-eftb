import { X2JS } from "./lib/x2js";

export function groupBy<T>(list: T[], getKey: (item: T) => string) {
    const result: { [key: string]: T[] } = {};
    for (const item of list) {
        const key = getKey(item);
        const group = result[key] ?? [];
        group.push(item);
        result[key] = group;
    }
    return result;
}

export function parseFile(filename): Promise<any> {
    const [name, ext] = filename.split('.');
    return fetchFileContent(`../files/${filename}`)
        .then(content => {
            switch (ext) {
                case 'json':
                    return JSON.parse(content);
                case 'xml':
                    return xmlToJs(content);
                default:
                    return content;
            }
        });
}

function fetchFileContent(url): Promise<string> {
    return fetch(url)
        .then(response => response.text())
        .catch(e => {
            console.error('failed to download', url, e);
            throw e;
        });
}

// from https://www.convertjson.com/xml-to-json.htm
function xmlToJs(xml) {
    const x2js = new X2JS({
        skipEmptyTextNodesForObj: true,
        //arrayAccessForm: "property",
        stripWhitespaces: true,
        enableToStringFunc: false
    });
    const output = x2js.xml_str2json(xml);

    const keys = new Set();
    const objects = new Set();
    JSON.stringify(
        output,
        function (key, value) {
            if (Array.isArray(value))
                keys.add(key);
            if (value && typeof value === 'object' && !Array.isArray(value))
                objects.add(key);
            return value;
        });
    const json = JSON.stringify(
        output,
        function (key, value) {
            if (key === "__prefix")
                return undefined;
            if (keys.has(key) && !Array.isArray(value))
                return [value];
            if (value === "" && objects.has(key) && !keys.has(key))
                return undefined;
            return value;
        },
        3);
    return json;
}
