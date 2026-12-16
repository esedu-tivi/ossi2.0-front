import { ApolloClient, InMemoryCache, HttpLink, split } from '@apollo/client';
import { GraphQLWsLink } from '@apollo/client/link/subscriptions';
import { getMainDefinition } from '@apollo/client/utilities';
import { createClient } from 'graphql-ws';

const graphqlUrl = import.meta.env.VITE_GRAPHQL_URL || '/graphql';

const httpLink = new HttpLink({
    uri: graphqlUrl,
    fetch: (uri, options = {}) => {
        const token = sessionStorage.getItem('mutatedToken');

        options.headers = {
            ...options.headers,
            Authorization: token ? token : '',
        };

        return fetch(uri, options);
    },
});

const wsLink = new GraphQLWsLink(createClient({
    url: () => {
        const url = new URL(graphqlUrl, window.location.href);
        url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
        return url.href;
    },
    lazy: true,
    connectionParams: () => ({
        Authorization: sessionStorage.getItem('mutatedToken') ?? '',
    }),
}));

// Only subscriptions use the WebSocket connection.
const link = split(
    ({ query }) => {
        const definition = getMainDefinition(query);
        return definition.kind === 'OperationDefinition' && definition.operation === 'subscription';
    },
    wsLink,
    httpLink,
);

export const client = new ApolloClient({
    link,
    cache: new InMemoryCache({
        typePolicies: {
            MeResponse: {
                keyFields: false,
            },
        },
    }),
});
